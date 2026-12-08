import fastify, { FastifyInstance } from 'fastify';
import { NotFoundError } from '@ecommerce/common';
import { errorHandler } from '../middleware/errorHandler';

const buildApp = (): FastifyInstance => {
  const app = fastify({ logger: false });
  app.setErrorHandler(errorHandler);

  app.get('/base-error', () => {
    throw new NotFoundError('상품을 찾을 수 없습니다');
  });
  app.get('/plain-error', () => {
    throw new Error('예상하지 못한 오류');
  });
  app.get('/status-only', () => {
    throw Object.assign(new Error('잘못된 요청'), { status: 400 });
  });
  app.get('/no-message', () => {
    throw Object.assign(new Error(''), { statusCode: 503 });
  });

  return app;
};

describe('errorHandler', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('statusCode 와 code 가 있는 오류는 그 값으로 응답한다', async () => {
    const res = await app.inject({ method: 'GET', url: '/base-error' });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({
      error: {
        message: '상품을 찾을 수 없습니다',
        status: 404,
        code: 'BIZ_3001',
        timestamp: expect.any(String),
      },
    });
  });

  it('일반 오류는 500 으로 응답한다', async () => {
    const res = await app.inject({ method: 'GET', url: '/plain-error' });

    expect(res.statusCode).toBe(500);
    expect(res.json().error).toMatchObject({ message: '예상하지 못한 오류', status: 500 });
  });

  it('statusCode 가 없으면 status 값을 쓴다', async () => {
    const res = await app.inject({ method: 'GET', url: '/status-only' });

    expect(res.statusCode).toBe(400);
    expect(res.json().error.status).toBe(400);
  });

  it('메시지가 비어 있으면 기본 메시지를 쓴다', async () => {
    const res = await app.inject({ method: 'GET', url: '/no-message' });

    expect(res.statusCode).toBe(503);
    expect(res.json().error.message).toBe('Internal Server Error');
  });

  it('응답의 timestamp 는 ISO 형식이다', async () => {
    const res = await app.inject({ method: 'GET', url: '/plain-error' });
    const { timestamp } = res.json().error;

    expect(new Date(timestamp).toISOString()).toBe(timestamp);
  });
});
