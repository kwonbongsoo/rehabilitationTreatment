import { createApp } from './app';
/**
 * 서버 시작 함수
 */
async function startServer(): Promise<void> {
  const app = await createApp();
  const port = process.env.PORT ? Number(process.env.PORT) : 4000;

  // 서버 시작
  app.listen(port, () => {
    console.info(`✨ Auth server started on port ${port}`);
    console.info(`🚀 http://localhost:${port}`);

    // Event Loop Lag 측정 시작
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- Docker 런타임에만 있는 메트릭 모듈이라 경로로 불러온다
      const { authMetrics } = require('/app/monitoring/koa-metrics.js');
      authMetrics.startEventLoopLagMeasurement('koa-auth-server', 5000);
      console.info('📈 Event Loop Lag 측정 시작됨');
    } catch (error) {
      console.warn('Failed to start Event Loop Lag measurement:', (error as Error).message);
    }
  });

  // 종료 시그널 처리
  process.on('SIGINT', gracefulShutdown);
  process.on('SIGTERM', gracefulShutdown);

  function gracefulShutdown(): void {
    console.info('🛑 Shutting down server...');
    // 여기에 리소스 정리 코드 추가
    process.exit(0);
  }
}

// 서버 시작
if (require.main === module) {
  startServer().catch((err) => {
    console.error('❌ Failed to start server:', err);
    process.exit(1);
  });
}
