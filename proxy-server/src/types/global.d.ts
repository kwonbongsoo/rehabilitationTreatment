export {};

declare global {
  // index.ts 가 메트릭 모듈을 불러와 전역에 올려 두고, 캐시 서비스가 읽어 쓴다.

  var ProxyMetrics: any;
}
