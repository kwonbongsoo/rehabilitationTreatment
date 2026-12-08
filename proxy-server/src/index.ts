// Bun 프록시 서버 - 게스트 토큰 발급 및 프록시
import { config, validateConfig, logConfig } from './config';
import { proxyHandler } from './handlers/proxy';
import { redisClient } from './services/redis';
import { withErrorHandling } from './middleware/errorHandler';

// 메트릭 시스템 import
const metricsPath = '/app/monitoring/bun-proxy-metrics.js';
let ProxyMetrics: any = null;
let createMetricsMiddleware: any = null;
let metricsHandler: any = null;
let healthHandler: any = null;

// 메트릭 시스템 동적 로딩
async function loadMetrics(): Promise<void> {
  try {
    if (process.env.METRICS_ENABLED === 'true') {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- Docker 런타임에만 있는 메트릭 모듈이라 경로로 불러온다
      const metricsModule = require(metricsPath);
      ProxyMetrics = metricsModule.ProxyMetrics;
      createMetricsMiddleware = metricsModule.createMetricsMiddleware;
      metricsHandler = metricsModule.metricsHandler;
      healthHandler = metricsModule.healthHandler;

      // 전역 객체에 ProxyMetrics 저장하여 캐시 서비스에서 접근 가능하도록 설정
      if (typeof globalThis !== 'undefined') {
        globalThis.ProxyMetrics = ProxyMetrics;
        console.info('✅ ProxyMetrics set to globalThis for cache service access');
      }

      console.info('✅ Proxy Server metrics system loaded successfully');
    } else {
      console.info('Proxy Server metrics disabled by METRICS_ENABLED flag');
    }
  } catch (error) {
    console.warn(
      '⚠️ Failed to load metrics in Proxy Server:',
      error instanceof Error ? error.message : error,
    );
    console.info('Proxy Server continues without metrics');
  }
}

// 메트릭 로딩 실행
await loadMetrics();

console.info('Proxy Server starting...');

// 설정 검증 및 로깅
try {
  validateConfig();
  logConfig();
} catch (error) {
  console.error('Configuration error:', error);
  process.exit(1);
}

// Redis 연결 초기화 및 웜업
async function initializeServices(): Promise<void> {
  try {
    // Redis 연결
    await redisClient.connect();
    console.info('✅ Redis cache service ready');

    // Redis 연결 테스트
    const pingResult = await redisClient.ping();
    console.info(`✅ Redis ping: ${pingResult ? 'SUCCESS' : 'FAILED'}`);

    // 컨테이너 웜업 - 유효한 테스트 토큰으로 JIT 최적화
    console.info('🔥 Warming up proxy server...');
    setTimeout(async () => {
      try {
        // 유효한 테스트 토큰으로 웜업
        await fetch(`http://localhost:${config.port}/`, {
          method: 'GET',
          headers: {
            'User-Agent': 'Warmup-Request',
            Authorization: `Bearer ${config.warmupToken}`,
          },
        }).catch(() => null);
        console.info('🔥 Server warmup completed');
      } catch (error) {
        console.info(
          '⚠️ Server warmup failed (expected):',
          error instanceof Error ? error.message : error,
        );
      }
    }, 1000); // 1초 후 웜업
  } catch (error) {
    console.warn('⚠️ Redis connection failed, caching disabled:', error);
  }
}

// 서비스 초기화 실행
initializeServices();

const server = Bun.serve({
  port: config.port,
  // Keep-alive 및 성능 최적화 설정
  development: false,
  maxRequestBodySize: 256 * 1024 * 1024, // 256MB

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);

    // 메트릭 엔드포인트 라우팅
    if (url.pathname === '/metrics' && metricsHandler) {
      return await metricsHandler(req);
    }

    if (url.pathname === '/health' && healthHandler) {
      return await healthHandler(req);
    }

    // 메트릭 미들웨어 적용
    let metricsMiddleware = null;
    if (createMetricsMiddleware && ProxyMetrics) {
      metricsMiddleware = createMetricsMiddleware();
    }

    // 메트릭 수집 시작
    if (metricsMiddleware) {
      metricsMiddleware.onRequest(req);
    }

    try {
      // 모든 요청을 프록시 핸들러로 처리 (토큰 검증 포함)
      const response = await withErrorHandling(proxyHandler.handleRequest.bind(proxyHandler))(req);

      // 메트릭 수집 완료
      if (metricsMiddleware) {
        metricsMiddleware.onResponse(req, response);
      }

      // Keep-alive 헤더 추가
      const headers = new Headers(response.headers);
      headers.set('Connection', 'keep-alive');
      headers.set('Keep-Alive', 'timeout=60, max=1000');

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    } catch (error) {
      // 메트릭 에러 수집
      if (metricsMiddleware) {
        metricsMiddleware.onError(req, error);
      }
      throw error;
    }
  },

  // 에러 핸들링
  error(error) {
    console.error('Server error:', error);
    return new Response('Internal Server Error', {
      status: 500,
      headers: {
        Connection: 'close',
      },
    });
  },
});

console.info(`✨ Proxy server running on http://localhost:${config.port}`);
console.info(`Proxying to: ${config.nextServer}`);
console.info(`📊 Ready to handle requests!`);

// Graceful shutdown
process.on('SIGINT', async () => {
  console.info('\n🛑 Shutting down proxy server...');
  await redisClient.disconnect();
  server.stop();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.info('\n🛑 Received SIGTERM, shutting down...');
  await redisClient.disconnect();
  server.stop();
  process.exit(0);
});
