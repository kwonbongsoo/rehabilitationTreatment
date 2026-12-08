import { BaseError, ErrorCode } from '../errors';
import { HttpClient } from '../utils/httpClient';

const mockFetch = jest.fn();

const response = (status: number, body: string, statusText = ''): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    statusText,
    text: () => Promise.resolve(body),
  }) as unknown as Response;

const lastCall = (): [string, RequestInit] => mockFetch.mock.calls.at(-1) as [string, RequestInit];

const catchError = async (promise: Promise<unknown>): Promise<BaseError> => {
  try {
    await promise;
  } catch (error) {
    return error as BaseError;
  }
  throw new Error('오류가 발생하지 않았습니다');
};

describe('HttpClient', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    mockFetch.mockReset();
    global.fetch = mockFetch as unknown as typeof fetch;
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  describe('요청 구성', () => {
    it('기본 주소 끝의 슬래시와 경로 앞의 슬래시를 정리해 주소를 만든다', async () => {
      mockFetch.mockResolvedValue(response(200, '{}'));

      await new HttpClient('http://api.test/').get('/items');
      expect(lastCall()[0]).toBe('http://api.test/items');

      await new HttpClient('http://api.test').get('items');
      expect(lastCall()[0]).toBe('http://api.test/items');
    });

    it('기본 헤더, 생성자 헤더, 요청 헤더 순으로 병합한다', async () => {
      mockFetch.mockResolvedValue(response(200, '{}'));
      const client = new HttpClient('http://api.test', { headers: { 'X-Service': 'bff' } });

      await client.get('/items', { headers: { Authorization: 'Bearer token' } });

      expect(lastCall()[1].headers).toEqual({
        'Content-Type': 'application/json',
        'X-Service': 'bff',
        Authorization: 'Bearer token',
      });
    });

    it('GET 과 DELETE 는 본문을 보내지 않는다', async () => {
      mockFetch.mockResolvedValue(response(200, '{}'));
      const client = new HttpClient('http://api.test');

      await client.get('/items');
      expect(lastCall()[1]).toMatchObject({ method: 'GET' });
      expect(lastCall()[1].body).toBeUndefined();

      await client.delete('/items/1');
      expect(lastCall()[1]).toMatchObject({ method: 'DELETE' });
      expect(lastCall()[1].body).toBeUndefined();
    });

    it.each(['post', 'put', 'patch'] as const)(
      '%s 는 객체 본문을 JSON 문자열로 보낸다',
      async (method) => {
        mockFetch.mockResolvedValue(response(200, '{}'));

        await new HttpClient('http://api.test')[method]('/items', { name: '상품' });

        expect(lastCall()[1].method).toBe(method.toUpperCase());
        expect(lastCall()[1].body).toBe('{"name":"상품"}');
      },
    );

    it('문자열 본문은 그대로 보낸다', async () => {
      mockFetch.mockResolvedValue(response(200, '{}'));

      await new HttpClient('http://api.test').post('/items', 'raw-body');

      expect(lastCall()[1].body).toBe('raw-body');
    });
  });

  describe('응답 처리', () => {
    it('JSON 응답을 파싱해 돌려준다', async () => {
      mockFetch.mockResolvedValue(response(200, '{"id":1,"name":"상품"}'));

      await expect(new HttpClient('http://api.test').get('/items/1')).resolves.toEqual({
        id: 1,
        name: '상품',
      });
    });

    it('빈 응답은 빈 객체로 돌려준다', async () => {
      mockFetch.mockResolvedValue(response(204, ''));

      await expect(new HttpClient('http://api.test').delete('/items/1')).resolves.toEqual({});
    });

    it('성공 응답이 JSON 이 아니면 INTERNAL_ERROR 를 던진다', async () => {
      mockFetch.mockResolvedValue(response(200, '<html>'));

      const error = await catchError(new HttpClient('http://api.test').get('/items'));

      expect(error).toBeInstanceOf(BaseError);
      expect(error.code).toBe(ErrorCode.INTERNAL_ERROR);
      expect(error.details?.reason).toBe('json_parse_error');
    });
  });

  describe('오류 처리', () => {
    it('실패 응답의 JSON 메시지와 상태 코드를 오류에 담는다', async () => {
      mockFetch.mockResolvedValue(response(404, '{"message":"상품 없음"}', 'Not Found'));

      const error = await catchError(new HttpClient('http://api.test').get('/items/9'));

      expect(error.code).toBe(ErrorCode.EXTERNAL_SERVICE_ERROR);
      expect(error.statusCode).toBe(404);
      expect(error.message).toBe('HTTP 404: 상품 없음');
      expect(error.details?.context).toMatchObject({
        url: 'http://api.test/items/9',
        status: 404,
        response: { message: '상품 없음' },
      });
    });

    it('실패 응답이 JSON 이 아니면 본문 텍스트를 메시지로 쓴다', async () => {
      mockFetch.mockResolvedValue(response(502, 'Bad Gateway'));

      const error = await catchError(new HttpClient('http://api.test').get('/items'));

      expect(error.statusCode).toBe(502);
      expect(error.message).toBe('HTTP 502: Bad Gateway');
    });

    it('요청이 중단되면 TIMEOUT_ERROR(408) 를 던진다', async () => {
      mockFetch.mockRejectedValue(Object.assign(new Error('aborted'), { name: 'AbortError' }));

      const error = await catchError(
        new HttpClient('http://api.test', { timeout: 1234 }).get('/items'),
      );

      expect(error.code).toBe(ErrorCode.TIMEOUT_ERROR);
      expect(error.statusCode).toBe(408);
      expect(error.message).toBe('Request timeout after 1234ms');
    });

    it('제한 시간이 지나면 요청을 중단시킨다', async () => {
      jest.useFakeTimers();
      mockFetch.mockImplementation(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () =>
              reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
            );
          }),
      );

      const pending = catchError(new HttpClient('http://api.test', { timeout: 50 }).get('/slow'));
      jest.advanceTimersByTime(50);
      const error = await pending;
      jest.useRealTimers();

      expect(error.code).toBe(ErrorCode.TIMEOUT_ERROR);
    });

    it.each(['ECONNREFUSED', 'ENOTFOUND', 'ECONNRESET'])(
      '%s 는 CONNECTION_ERROR(503) 로 바꾼다',
      async (reason) => {
        mockFetch.mockRejectedValue(new Error(`connect ${reason} 127.0.0.1:3002`));

        const error = await catchError(new HttpClient('http://api.test').get('/items'));

        expect(error.code).toBe(ErrorCode.CONNECTION_ERROR);
        expect(error.statusCode).toBe(503);
      },
    );

    it('그 밖의 실패는 EXTERNAL_SERVICE_ERROR(500) 로 바꾼다', async () => {
      mockFetch.mockRejectedValue(new Error('socket hang up'));

      const error = await catchError(new HttpClient('http://api.test').get('/items'));

      expect(error.code).toBe(ErrorCode.EXTERNAL_SERVICE_ERROR);
      expect(error.statusCode).toBe(500);
      expect(error.message).toBe('Network error: socket hang up');
    });
  });

  describe('requestMultiPartServer', () => {
    it('필드를 원래 순서대로, 파일은 이름과 형식을 붙여 multipart 본문으로 보낸다', async () => {
      mockFetch.mockResolvedValue(response(200, '{"ok":true}'));
      const formData = new FormData();
      formData.append('name', '상품');
      formData.append('image', new File(['file-content'], 'photo.png', { type: 'image/png' }));
      formData.append('price', '8000');

      const result = await new HttpClient('http://api.test').requestMultiPartServer(
        '/products',
        formData,
      );

      const [url, init] = lastCall();
      const headers = init.headers as Record<string, string>;
      const body = (init.body as unknown as Buffer).toString('utf8');

      expect(result).toEqual({ ok: true });
      expect(url).toBe('http://api.test/products');
      expect(init.method).toBe('POST');
      expect(headers['content-type']).toMatch(/^multipart\/form-data; boundary=/);
      expect(headers).not.toHaveProperty('Content-Type');
      expect(body).toContain('filename="photo.png"');
      expect(body).toContain('Content-Type: image/png');
      expect(body).toContain('file-content');
      expect(body.indexOf('name="name"')).toBeLessThan(body.indexOf('name="image"'));
      expect(body.indexOf('name="image"')).toBeLessThan(body.indexOf('name="price"'));
    });

    it('실패 응답은 상태 코드를 담은 오류로 바꾼다', async () => {
      mockFetch.mockResolvedValue(response(413, '{"message":"파일이 너무 큽니다"}'));
      const formData = new FormData();
      formData.append('name', '상품');

      const error = await catchError(
        new HttpClient('http://api.test').requestMultiPartServer('/products', formData),
      );

      expect(error.statusCode).toBe(413);
      expect(error.message).toBe('HTTP 413: 파일이 너무 큽니다');
    });
  });
});
