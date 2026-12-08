// 이 파일을 모듈로 만들어야 아래 선언이 fastify 타입을 대체하지 않고 보강한다.
import 'fastify';

declare module 'fastify' {
  interface FastifyInstance {
    diContainer: {
      resolve<T>(key: string): T;
    };
  }
}
