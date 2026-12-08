# E-Commerce 플랫폼

마이크로서비스 아키텍처 기반의 이커머스 플랫폼으로, Kong API Gateway, BFF(Backend for Frontend) 패턴, 그리고 Redis 기반 HTML 캐싱 프록시 서버를 적용한 웹 애플리케이션입니다.

| UI 데모 | 성능 지표 (Lighthouse) |
|---------|------------------------|
| ![UI](커머스.png) | ![Performance](lighthouse.png) |

## 아키텍처 개요

```mermaid
graph LR
    Client[클라이언트] --> Proxy["Proxy Server :9000<br/>HTML 캐싱 · 게스트 토큰"]
    Proxy -->|HTML/RSC| Frontend["Next.js :3000"]
    Proxy -->|/api/*| Kong["Kong Gateway :8000<br/>토큰 검증 · 멱등성 · 캐싱"]
    Frontend -.->|직접 인증| Auth
    Kong --> BFF["BFF :3001"]
    Kong --> Auth["Auth :4000"]
    Kong --> Member["Member :5000"]
    BFF --> Member
    BFF --> Product["Product :3002"]
    Auth --> Redis[(Redis)]
    Member --> PostgreSQL[(PostgreSQL)]
    Product --> ProductDB[(Product PostgreSQL)]
```

상세 다이어그램과 데이터 플로우는 [아키텍처 문서](docs/architecture.md)를 참고하세요.

## 서비스 구성

| 서비스 | 포트 | 기술 스택 | 역할 |
|--------|------|-----------|------|
| Proxy Server | 9000 | Bun | HTML 캐싱 프록시, 게스트 토큰 발급 |
| Frontend | 3000 | Next.js 14 | 웹 애플리케이션 (DDD, Zustand) |
| Kong Gateway | 8000 | Kong CE 3.9 | API 라우팅, JWT 검증, 멱등성, 응답 캐싱 |
| BFF Server | 3001 | Fastify | 마이크로서비스 API 집계, UI 최적화 변환 |
| Auth Server | 4000 | Koa.js | JWT 발급/검증, Redis 세션 관리 |
| Member Server | 5000 | Fastify + Prisma | 회원 CRUD (PostgreSQL) |
| Product Server | 3002 | NestJS + TypeORM | 상품/카테고리 관리, S3 이미지 업로드 |

모든 서비스는 TypeScript로 작성되었습니다. 서비스별 상세는 [서비스 구성 문서](docs/services.md)를 참고하세요.

## 빠른 시작

요구사항: Node.js 18+, npm 9+, Bun, Docker & Docker Compose

```bash
git clone [repository-url]
cd [repository-name]

# 서비스별 .env 파일 작성 후 (docs/getting-started.md 참고)
docker-compose up --build
```

실행 후 http://localhost:9000 으로 접속합니다. 의존성 설치와 서비스별 환경 변수는 [시작하기](docs/getting-started.md), 리소스 사양별 실행은 [Docker 최적화 가이드](README-DOCKER.md)를 참고하세요.

## 주요 성과

- **프록시 HTML 캐싱**: Redis 로컬화 후 프록시 경유 응답 0.555초 → 0.007초 (79배 개선), Next.js 직접 접속보다 1.7배 빠름
- **Kong 최적화**: 메모리 사용량 75% 감소, `/api/home`·`/api/categories` Redis 캐싱(TTL 5분) + 자동 웜업
- **이미지 최적화**: 클라이언트 사이드 압축(평균 70-80% 용량 감소) + Cloudflare Workers/Next.js Image 병행
- **모니터링**: Prometheus + Grafana 기반 전 서비스 메트릭 수집

## 문서

| 문서 | 내용 |
|------|------|
| [아키텍처](docs/architecture.md) | 시스템 구조, 데이터 플로우, Kong 플러그인, 네트워크, 새 서비스 추가 방법 |
| [서비스 구성](docs/services.md) | 서비스별 역할, 기능, 엔드포인트 |
| [Kong 캐싱 전략](docs/kong-caching.md) | 엔드포인트별 캐시 구성, 웜업, 모니터링 헤더 |
| [시작하기](docs/getting-started.md) | 설치, 서비스별 환경 변수, 실행 |
| [API 사용 예시](docs/api-examples.md) | 인증, Gateway 호출, 상품 생성 curl 예시 |
| [테스트](docs/testing.md) | 테스트 구현 현황, 통합 테스트 시나리오, 실행 방법 |
| [이미지 최적화](docs/image-optimization.md) | Cloudflare Workers vs Next.js Image 비교, 이미지 압축 |
| [프록시 성능 테스트](docs/proxy-performance.md) | ISR/Redis 시나리오별 측정, 정적 자산 최적화 |
| [프록시 이슈 해결](docs/proxy-issues.md) | 미들웨어 리다이렉트 이슈, Health Check 최적화 |
| [로드맵](docs/roadmap.md) | 완료된 Phase와 향후 계획 |
| [Docker 최적화 가이드](README-DOCKER.md) | 사양별 실행, 리소스 사용량, 트러블슈팅 |
| [멱등성 테스트 가이드](IDEMPOTENCY_TEST_GUIDE.md) | 중복 클릭 방지 테스트 시나리오 |
| [모니터링 가이드](monitoring/README.md) | Prometheus + Grafana 구성 |

## 참고 문서

[Kong Gateway](https://docs.konghq.com/) · [Fastify](https://www.fastify.io/) · [Next.js](https://nextjs.org/docs) · [Prisma](https://www.prisma.io/docs) · [NestJS](https://docs.nestjs.com/) · [Koa](https://koajs.com/) · [Docker Compose](https://docs.docker.com/compose/)

## 라이선스

MIT License
