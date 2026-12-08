# 아키텍처

[← README로 돌아가기](../README.md)

서비스별 상세는 [서비스 구성](services.md), Kong 캐싱은 [Kong 캐싱 전략](kong-caching.md)을 참고하세요.

## 시스템 아키텍처

```mermaid
graph TB
    subgraph "External"
        Client[클라이언트 브라우저/앱]
    end

    subgraph "Proxy Layer"
        Proxy["Bun Proxy Server<br/>Port 9000<br/>HTML 캐싱 Redis<br/>RSC 직접 프록시<br/>게스트 토큰 발급"]
    end

    subgraph "Frontend Layer"
        Frontend["Next.js E-Commerce App<br/>Port 3000<br/>쿠키 to Bearer 토큰 변환"]
    end

    subgraph "Internal Docker Network"
        subgraph "API Gateway"
            Kong["Kong API Gateway<br/>Port 8000<br/>API 프록시<br/>JWT 토큰 검증<br/>멱등성 처리<br/>라우팅"]
        end

        subgraph "Authentication Layer"
            Auth["Auth 서비스<br/>Koa.js Port 4000<br/>JWT 발급/검증<br/>사용자 인증<br/>세션 관리"]
        end

        subgraph "BFF Layer"
            BFF["BFF Server<br/>Fastify Port 3001<br/>UI 최적화 변환<br/>비즈니스 로직 조합"]
        end

        subgraph "Business Services"
            Member["Member 서비스<br/>Fastify Port 5000<br/>회원 관리<br/>CRUD 연산"]
            Product["Product 서비스<br/>NestJS Port 3002<br/>상품 관리<br/>카테고리 & 상품 CRUD<br/>S3 이미지 업로드"]
            Other["기타 비즈니스 서비스<br/>미구현 상태<br/>Order Payment Cart"]
        end

        subgraph "Data Layer"
            Redis[("Redis<br/>토큰 저장<br/>세션 관리<br/>멱등성 캐시")]
            PostgreSQL[("PostgreSQL Database<br/>회원 데이터")]
            ProductDB[("Product PostgreSQL<br/>상품 & 카테고리 데이터<br/>독립 데이터베이스")]
        end
    end

    %% External connections
    Client -->|HTTP 요청| Proxy
    Proxy -->|캐시 HIT| Client
    Proxy -->|HTML/RSC 요청| Frontend
    Frontend -->|응답| Proxy
    Proxy -->|응답| Client

    %% Proxy to internal services
    Proxy -->|/api/* 요청| Kong
    Frontend -.->|직접 인증| Auth

    %% Kong routing
    Kong --> BFF
    Kong --> Auth
    Kong --> Member
    Kong --> Product

    %% BFF connections - 데이터 집계만
    BFF --> Member
    BFF --> Product
    BFF --> Other

    %% Service to data connections
    Auth --> Redis
    Member --> PostgreSQL
    Product --> ProductDB

    %% Styling
    style Client fill:#e3f2fd
    style Proxy fill:#f0f4ff
    style Frontend fill:#f3e5f5
    style Kong fill:#e8f5e8
    style Auth fill:#fff3e0
    style BFF fill:#e1f5fe
    style Member fill:#fff3e0
    style Redis fill:#ffebee
    style PostgreSQL fill:#f1f8e9
    style Other fill:#fafafa
```

## 데이터 플로우

```mermaid
sequenceDiagram
    participant C as Client
    participant F as Next.js Frontend
    participant K as Kong Gateway
    participant B as BFF Server
    participant A as Auth Service
    participant M as Member Service
    participant R as Redis
    participant DB as PostgreSQL

    Note over C,DB: 현재 구현된 아키텍처

    %% 인증 플로우
    rect rgb(255, 248, 220)
        Note over C,R: 사용자 인증 플로우
        C->>F: 로그인 요청
        F->>A: 직접 통신 (포트 4000)
        A->>R: 세션 확인
        A->>R: JWT 토큰 저장
        A-->>F: JWT 토큰 반환
        F-->>C: HttpOnly 쿠키 설정
    end

    %% API 요청 플로우 (BFF 경유)
    rect rgb(240, 248, 255)
        Note over C,DB: BFF를 통한 데이터 집계 플로우
        C->>F: 홈페이지 요청
        F->>F: 쿠키 → Bearer 토큰 변환
        F->>K: Kong Gateway 호출 (/api/home)

        K->>K: 토큰 검증 + 멱등성 체크
        K->>B: BFF Server 라우팅 (포트 3001)

        Note over B,DB: BFF가 여러 서비스에서 데이터 집계
        B->>M: Member 서비스 호출
        M->>DB: 데이터베이스 쿼리
        M-->>B: 회원 데이터

        B->>B: UI 최적화 데이터 변환
        B-->>K: 집계된 응답
        K-->>F: 최종 응답
        F-->>C: 홈페이지 렌더링
    end

    %% 직접 서비스 요청 플로우
    rect rgb(248, 255, 248)
        Note over C,DB: 직접 서비스 호출 플로우
        C->>F: 회원 관리 요청
        F->>K: Kong Gateway 호출 (/api/members)

        K->>K: 토큰 검증 + 멱등성 체크
        K->>M: Member 서비스 직접 호출 (포트 5000)
        M->>DB: 데이터베이스 쿼리
        M-->>K: 회원 데이터
        K-->>F: 최종 응답
        F-->>C: 회원 정보 표시
    end
```

## Kong Gateway 플러그인 구성

```mermaid
graph TD
    Request[Incoming Request] --> Kong{Kong Gateway<br/>Port 8000}

    Kong --> |"/api/auth/*"| AuthRoute[Auth Server<br/>Port 4000<br/>플러그인 없음]
    Kong --> |"그 외 /api/*"| TokenValidator[token-validator plugin<br/>JWT 토큰 검증<br/>Auth Server 연동<br/>Port 4000]
    TokenValidator --> |Invalid| Reject[401 Unauthorized]
    TokenValidator --> |Valid| Route{라우트별 플러그인}

    Route --> |"/api/home, /api/categories"| Cache[simple-redis-cache plugin<br/>GET 응답 캐싱<br/>TTL 5분]
    Route --> |"/api/products, /api/members,<br/>/api/v1/products, /api/v1/categories"| Idempotency[idempotency plugin<br/>쓰기 요청 중복 방지<br/>Redis 저장]

    Cache --> |HIT| Cached[Cached Response<br/>from Redis]
    Cache --> |MISS| BFFRoute[BFF Server<br/>Port 3001]
    Idempotency --> |Duplicate| Cached
    Idempotency --> |"New: /api/products"| BFFRoute
    Idempotency --> |"New: /api/members"| MemberRoute[Member Server<br/>Port 5000]
    Idempotency --> |"New: /api/v1/*"| ProductRoute[Product Server<br/>Port 3002]

    BFFRoute --> Response[Response to Client]
    AuthRoute --> Response
    MemberRoute --> Response
    ProductRoute --> Response
    Cached --> Response

    style TokenValidator fill:#fff3e0
    style Idempotency fill:#e8f5e8
    style Cache fill:#e1f5fe
    style Reject fill:#ffebee
    style Cached fill:#f3e5f5
    style Response fill:#e8f5e8
```

라우트별 플러그인 구성(`kong/kong.yml.template` 기준):

| 경로 | 대상 서비스 | token-validator | idempotency | simple-redis-cache |
|------|-------------|:---:|:---:|:---:|
| `/api/auth` | Auth Server | - | - | - |
| `/api/home` | BFF Server | ✅ | - | ✅ (2MB) |
| `/api/categories` | BFF Server | ✅ | - | ✅ (1MB) |
| `/api/products` | BFF Server | ✅ | POST·PUT·PATCH | - |
| `/api/members` | Member Server | ✅ | POST·PUT·PATCH | - |
| `/api/v1/products` | Product Server | ✅ | POST·PUT·PATCH·DELETE | - |
| `/api/v1/categories` | Product Server | ✅ | POST·PUT·PATCH·DELETE | - |

## 주요 특징

### 보안 & 인증
- **Kong API Gateway**: 중앙집중식 API 관리 및 보안
- **JWT 기반 인증**: token-validator 플러그인으로 토큰 검증
- **Redis 세션 관리**: 확장 가능한 세션 저장소
- **멱등성 보장**: 중복 요청 방지 (Redis 기반)
- **내부 네트워크 격리**: Docker 네트워크로 서비스 보호

### 성능 & 안정성
- **BFF 패턴**: 프론트엔드 최적화된 API 응답
- **마이크로서비스**: 서비스별 독립적 확장
- **멱등성 처리**: 안전한 재시도 메커니즘

### 아키텍처 패턴
- **Clean Architecture**: 계층 분리 및 의존성 관리
- **Domain-Driven Design**: 비즈니스 로직 중심 설계
- **API Gateway Pattern**: 중앙집중식 API 관리
- **Backend for Frontend**: 클라이언트 최적화

## 네트워크 구성

```mermaid
graph LR
    subgraph "External Network"
        Internet[Internet]
        Client[Client Applications]
    end

    subgraph "Docker Network: app-network"
        subgraph "Proxy Layer"
            Proxy[Bun Proxy Server<br/>Port 9000<br/>HTML 캐싱]
        end

        subgraph "Frontend"
            NextJS[Next.js<br/>Port 3000]
        end

        subgraph "Gateway Layer"
            Kong[Kong Gateway<br/>Proxy: 8000]
        end

        subgraph "Service Mesh"
            Auth[koa-auth-server<br/>Port 4000]
            Member[fastify-member-server<br/>Port 5000]
            BFF[bff-server<br/>Port 3001]
            Product[product-domain-server<br/>Port 3002]
        end

        subgraph "Data Layer"
            Redis[Redis<br/>Sessions & Cache]
            PostgreSQL[PostgreSQL<br/>Member Data]
            ProductDB[product-db<br/>Product Data]
        end
    end

    %% External connections
    Internet --> Client
    Client -->|HTTP Port 9000| Proxy
    Proxy -->|HTML/RSC| NextJS

    %% Internal network connections
    NextJS -.->|Direct Auth| Auth
    NextJS -->|API Gateway| Kong

    Kong --> BFF
    Kong --> Auth
    Kong --> Member
    Kong --> Product

    %% BFF connections (데이터 집계만)
    BFF --> Member
    BFF --> Product

    %% Data connections
    Auth --> Redis
    Member --> PostgreSQL
    Product --> ProductDB
    Kong --> Redis
    Proxy --> Redis

    %% Port exposure
    Proxy -.->|Exposed| Internet
    NextJS -.->|"Exposed (dev/min 구성만)"| Internet
    Kong -.->|"Exposed (prod 구성만)"| Internet

    style Proxy fill:#f0f4ff
    style Kong fill:#e8f5e8
    style BFF fill:#e1f5fe
    style Redis fill:#ffebee
    style PostgreSQL fill:#f1f8e9
```

호스트로 노출되는 포트는 compose 구성에 따라 다릅니다.

| 구성 | 호스트에 노출되는 포트 |
|------|------------------------|
| 기본 (`docker-compose.yaml`) | Proxy 9000 |
| 개발 (`docker-compose.override.yml` 자동 병합) | 위 포트 + Next.js 3000, Redis 6379, BFF 3001, Auth 4000, Member 5000, Product 3002, PostgreSQL 5432, Product DB 5434 |
| 최저 사양 (`docker-compose.min.yml`) | Proxy 9000, Next.js 3000 |
| 프로덕션 (`docker-compose.prod.yml`) | Proxy 9000, Kong 8000, Nginx 80/443 |

개발·최저 사양 구성은 `NEXT_PUBLIC_STATIC_URL=http://localhost:3000`으로 빌드되어 브라우저가 JS/CSS와 `/_next/image`를 3000 포트에서 직접 받습니다. 프로덕션 구성은 이 값을 비우고 빌드하며, nginx가 `/_next/` 요청을 내부 네트워크의 Next.js로 전달하므로 3000 포트를 열지 않습니다. 브라우저의 API 호출 주소(`NEXT_PUBLIC_PROXY_API_URL`)도 프로덕션에서는 비워서 같은 출처로 호출하며, nginx가 `/api/`를 프록시 서버로 보내 토큰 처리 후 Kong으로 전달합니다.

개발 구성에서는 Kong(8000)이 호스트로 노출되지 않습니다. 호스트에서 Kong을 직접 호출하려면 `docker-compose.override.yml`의 Kong `ports` 주석을 해제하세요.

## 🔧 개발 가이드

### 새로운 비즈니스 서비스 추가
1. **Kong에 서비스 추가**
```yaml
# kong/kong.yml.template
services:
  - name: product-service
    url: http://product-service:8000
    routes:
      - name: product-api
        paths:
          - /api/products
        plugins:
          - name: token-validator
          - name: idempotency
```

2. **BFF에서 서비스 호출 추가**
```typescript
// BFF에서 새 서비스 연동
export class BFFService {
  constructor(
    private memberService: MemberService,
    private productService: ProductService // 새 서비스 추가
  ) {}
}
```
