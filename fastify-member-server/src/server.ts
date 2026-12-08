import { buildApp } from './app';
import { EnvValidator } from '@ecommerce/common';

// 환경변수 검증
try {
  EnvValidator.validate({
    required: ['DATABASE_URL', 'REDIS_URL', 'REDIS_PASSWORD'],
    optional: {
      NODE_ENV: 'development',
      PORT: '5000',
      REDIS_PORT: '6379',
      REDIS_DB: '0',
    },
    production: ['NODE_ENV'],
  });

  // 추가 검증
  if (process.env.DATABASE_URL) {
    EnvValidator.validateUrl('DATABASE_URL');
  }
  if (process.env.PORT) {
    EnvValidator.validateNumber('PORT', 1, 65535);
  }
  if (process.env.REDIS_PORT) {
    EnvValidator.validateNumber('REDIS_PORT', 1, 65535);
  }
} catch (error) {
  console.error('환경변수 검증 실패:', error instanceof Error ? error.message : error);
  process.exit(1);
}

async function start(): Promise<void> {
  const app = await buildApp();
  const PORT = process.env.PORT ? Number(process.env.PORT) : 5000;
  try {
    await app.listen({ port: PORT, host: '0.0.0.0' });
    console.info(`Member server is running on http://localhost:${PORT}`);

    // Event Loop Lag 측정 시작
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- Docker 런타임에만 있는 메트릭 모듈이라 경로로 불러온다
      const { metrics } = require('/app/monitoring/member-metrics.js');
      const intervalId = metrics.startEventLoopLagMeasurement('member-server', 5000);
      console.info('📈 Member Server Event Loop Lag 측정 시작됨');

      // 서버 종료시 interval 정리
      const gracefulShutdown = (): void => {
        if (intervalId) clearInterval(intervalId);
        app.close().then(() => {
          console.info('✅ Member server closed gracefully');
          process.exit(0);
        });
      };

      process.on('SIGTERM', gracefulShutdown);
      process.on('SIGINT', gracefulShutdown);
    } catch (error) {
      console.warn('Failed to start Event Loop Lag measurement:', (error as Error).message);
    }
  } catch (err) {
    app.log.error(err);
    console.info(`Error: ${err instanceof Error ? err.message : 'Unknown error'}`);
    process.exit(1);
  }
}

start();
