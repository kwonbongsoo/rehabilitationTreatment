import {
  AuthenticationError,
  BaseError,
  DuplicateResourceError,
  ErrorCode,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../errors';

describe('BaseError', () => {
  it('코드, 메시지, 상세 정보, 상태 코드를 보관한다', () => {
    const details = { field: 'email', reason: 'invalid' };
    const error = new BaseError(ErrorCode.INVALID_INPUT, '잘못된 입력', details, 422);

    expect(error.code).toBe(ErrorCode.INVALID_INPUT);
    expect(error.message).toBe('잘못된 입력');
    expect(error.details).toEqual(details);
    expect(error.statusCode).toBe(422);
  });

  it('상태 코드를 생략하면 500 이다', () => {
    const error = new BaseError(ErrorCode.INTERNAL_ERROR, '서버 오류');

    expect(error.statusCode).toBe(500);
    expect(error.details).toBeUndefined();
  });

  it('Error 를 상속하고 name 은 클래스 이름이다', () => {
    const error = new BaseError(ErrorCode.INTERNAL_ERROR, '서버 오류');

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('BaseError');
    expect(error.stack).toContain('BaseError');
  });

  describe('toResponse', () => {
    it('표준 오류 응답 형식으로 변환한다', () => {
      const details = { field: 'name', reason: 'required' };
      const response = new BaseError(
        ErrorCode.VALIDATION_ERROR,
        '검증 실패',
        details,
        400,
      ).toResponse();

      expect(response).toEqual({
        success: false,
        error: {
          code: 'VAL_2001',
          message: '검증 실패',
          details,
        },
        timestamp: expect.any(String),
      });
      expect(new Date(response.timestamp).toISOString()).toBe(response.timestamp);
    });

    it('상세 정보가 없으면 details 키를 넣지 않는다', () => {
      const response = new BaseError(ErrorCode.INTERNAL_ERROR, '서버 오류').toResponse();

      expect(response.error).not.toHaveProperty('details');
    });
  });
});

describe('비즈니스 오류 클래스', () => {
  it.each([
    ['ValidationError', new ValidationError('검증 실패'), ErrorCode.VALIDATION_ERROR, 400],
    ['AuthenticationError', new AuthenticationError(), ErrorCode.INVALID_CREDENTIALS, 401],
    ['ForbiddenError', new ForbiddenError(), ErrorCode.FORBIDDEN, 403],
    ['NotFoundError', new NotFoundError(), ErrorCode.RESOURCE_NOT_FOUND, 404],
    [
      'DuplicateResourceError',
      new DuplicateResourceError('중복'),
      ErrorCode.DUPLICATE_RESOURCE,
      409,
    ],
  ])('%s 는 정해진 코드와 상태 코드를 쓴다', (name, error, code, statusCode) => {
    expect(error).toBeInstanceOf(BaseError);
    expect(error.name).toBe(name);
    expect(error.code).toBe(code);
    expect(error.statusCode).toBe(statusCode);
  });

  it('메시지를 생략하면 기본 메시지를 쓴다', () => {
    expect(new AuthenticationError().message).toBe('Authentication failed');
    expect(new ForbiddenError().message).toBe('Access forbidden');
    expect(new NotFoundError().message).toBe('Resource not found');
  });

  it('메시지를 주면 그 메시지를 쓴다', () => {
    expect(new NotFoundError('상품 없음').message).toBe('상품 없음');
  });

  it('ValidationError 와 DuplicateResourceError 는 상세 정보를 전달한다', () => {
    const details = { field: 'slug', reason: 'duplicate' };

    expect(new ValidationError('검증 실패', details).details).toEqual(details);
    expect(new DuplicateResourceError('중복', details).details).toEqual(details);
  });
});
