import dotenv from 'dotenv';
dotenv.config();

import fastify, { FastifyInstance } from 'fastify';
import fastifyCors from '@fastify/cors';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import diContainer from './plugins/diContainer';
import memberRoutes from './routes/memberRoutes';
import { PrismaClient } from '@prisma/client';
import { MemberService } from './services/memberService';
import { MemberController } from './controllers/memberController';
// Kong에서 멱등성 처리하므로 Fastify 레벨에서는 주석 처리
// import { IdempotencyMiddleware } from './middlewares/idempotencyMiddleware';
// import { redisClient } from './utils/redisClient';
import './types/fastify'; // 타입 확장 임포트

// Member 서버 전용 메트릭 시스템 import
const metricsPath = '/app/monitoring/member-metrics.js';
let metricsModule: any = null;

// Member 메트릭 시스템 동적 로딩
async function loadMetrics(): Promise<any> {
  try {
    if (process.env.METRICS_ENABLED === 'true') {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- Docker 런타임에만 있는 메트릭 모듈이라 경로로 불러온다
      metricsModule = require(metricsPath);
      console.info('Member Server metrics system loaded successfully');
      return metricsModule;
    } else {
      console.info('Member Server metrics disabled by METRICS_ENABLED flag');
      return null;
    }
  } catch (error) {
    console.warn(
      'Failed to load metrics in Member Server:',
      error instanceof Error ? error.message : error,
    );
    console.info('Member Server continues without metrics');
    return null;
  }
}

function validateConfig(): void {
  const requiredEnvVars = ['DATABASE_URL'];

  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      throw new Error(`Missing required environment variable: ${envVar}`);
    }
  }
}

// 앱 생성 코드
export async function buildApp(): Promise<FastifyInstance> {
  validateConfig();

  const app = fastify({
    logger: true,
  });

  // 메트릭 시스템 로드 및 등록
  const metrics = await loadMetrics();
  if (metrics && metrics.metricsPlugin) {
    await app.register(metrics.metricsPlugin, {
      serviceName: 'member-server',
    });
    console.info('Metrics plugin registered for member-server');
  }

  // 싱글톤 의존성 설정
  const prisma = new PrismaClient();
  const memberService = MemberService.getInstance(prisma);
  await memberService.init();
  const memberController = MemberController.getInstance(memberService);

  // 의존성 주입 컨테이너 등록
  await app.register(diContainer);

  // CORS 설정
  await app.register(fastifyCors, {
    origin: true,
  });

  // Swagger 스키마 설정
  await app.register(fastifySwagger, {
    swagger: {
      info: {
        title: 'Member API',
        description: 'Member service API documentation',
        version: '1.0.0',
      },
      basePath: '/api/members',
    },
  });

  // Swagger UI 설정
  await app.register(fastifySwaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: true,
    },
  });

  // Kong에서 멱등성 처리하므로 Fastify 레벨 멱등성 미들웨어 주석 처리
  // 멱등성 미들웨어를 전역 스코프에서 직접 등록 (스코프 문제 해결)
  // const idempotencyMiddleware = new IdempotencyMiddleware({
  //   redis: redisClient,
  //   ttl: 60,
  //   keyPrefix: 'member-idempotency:'
  // });

  // 전역 훅으로 직접 등록
  // app.addHook('onRequest', async (request, reply) => {
  //   await idempotencyMiddleware.onRequest(request, reply);
  // });

  // onSend 훅으로 응답 캐싱 (비동기 처리)
  // app.addHook('onSend', async (request, reply, payload) => {
  //   return await idempotencyMiddleware.onSend(request, reply, payload);
  // });

  // 라우트 등록
  await app.register(memberRoutes(memberController), { prefix: '/api/members' });

  // // 헬스체크 엔드포인트
  // app.get('/health', async () => {
  //   return { status: 'ok', timestamp: new Date() };
  // });

  return app;
}
