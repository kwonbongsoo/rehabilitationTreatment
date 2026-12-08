# 시작하기

[← README로 돌아가기](../README.md)

## 요구사항
- Node.js 18+
- npm 9+
- Docker & Docker Compose
- Redis (Cloud 또는 로컬)

## 설치 및 실행

1. **저장소 클론**
```bash
git clone [repository-url]
cd [repository-name]
```

2. **의존성 설치**
```bash
# 공통 모듈
cd common && npm install && cd ..

# 프록시 서버
cd proxy-server && bun install && cd ..

# BFF 서버
cd bff-server && npm install && cd ..

# 인증 서버
cd koa-auth-server && npm install && cd ..

# 회원 서버
cd fastify-member-server && npm install && cd ..

# 상품 도메인 서버
cd product-domain-server && npm install && cd ..

# 프론트엔드
cd ecommerce-app && npm install && cd ..
```

3. **환경 변수 설정**

각 서비스별로 `.env` 파일을 생성하고 다음 설정을 추가하세요. `docker-compose.yaml`은 아래 9개 `.env` 파일을 모두 참조하므로 하나라도 없으면 실행되지 않습니다.

Redis는 compose에 포함된 로컬 컨테이너(`redis:6379`)를 사용합니다. `REDIS_PASSWORD`는 `redis/.env`와 각 서비스 `.env`에 같은 값을 넣으세요.

**Redis 설정**
```bash
# redis/.env
REDIS_PASSWORD=your-redis-password
```

```bash
# redis-init/.env (파일은 있어야 하며, 값은 선택: 시작 시 Redis에 넣어 둘 초기 토큰)
INIT_TOKEN_KEY=your-init-token-key
INIT_TOKEN_VALUE=your-init-token-value
```

**Proxy Server 설정**
```bash
# proxy-server/.env
PORT=9000
NODE_ENV=development
NEXT_SERVER=http://ecommerce-app:3000
KONG_GATEWAY_URL=http://kong:8000
LOG_LEVEL=info
ENABLE_REQUEST_LOGGING=true
AUTH_SERVICE_URL=http://koa-auth-server:4000
AUTH_SERVICE_TIMEOUT=5000
AUTH_BASIC_KEY=your-auth-basic-key
AUTH_PREFIX=/api/auth
WARMUP_TOKEN=your-test-token-for-warmup
REDIS_URL=redis
REDIS_PORT=6379
REDIS_DB=0
REDIS_PASSWORD=your-redis-password
```

**Kong Gateway 설정**
```bash
# kong/.env
# Kong Database Configuration
KONG_DATABASE=off
KONG_DECLARATIVE_CONFIG=/tmp/kong.yml
KONG_PLUGINS=token-validator,idempotency,simple-redis-cache

# Kong 성능 최적화
KONG_LOG_LEVEL=error
KONG_NGINX_WORKER_PROCESSES=1
KONG_NGINX_KEEPALIVE_REQUESTS=10000
KONG_NGINX_KEEPALIVE_TIMEOUT=75s
KONG_PROXY_ACCESS_LOG=off
KONG_ADMIN_ACCESS_LOG=off
KONG_PROXY_LISTEN=0.0.0.0:8000
KONG_ADMIN_LISTEN=0.0.0.0:8001, 0.0.0.0:8444 ssl

# Redis 설정
REDIS_URL=redis
REDIS_PORT=6379
REDIS_DB=0
REDIS_PASSWORD=your-redis-password
IDEMPOTENCY_TTL=60

# JWT 및 인증
JWT_SECRET=your-long-jwt-secret-key
TEST_TOKEN=your-test-token-for-warmup

# 서비스 URL
AUTH_SERVER_URL=http://koa-auth-server:4000
MEMBER_SERVER_URL=http://fastify-member-server:5000
BFF_SERVER_URL=http://bff-server:3001
PRODUCT_SERVICE_URL=http://product-domain-server:3002
```

**BFF Server 설정**
```bash
# bff-server/.env
PORT=3001
HOST=0.0.0.0
NODE_ENV=production
# 필수 (없으면 서버가 시작되지 않음)
KOA_AUTH_SERVER_URL=http://koa-auth-server:4000
FASTIFY_MEMBER_SERVER_URL=http://fastify-member-server:5000
PRODUCT_SERVICE_URL=http://product-domain-server:3002/api/v1
CORS_ORIGIN=*
REQUEST_TIMEOUT=5000
LOG_LEVEL=info
```

**Auth Server 설정**
```bash
# koa-auth-server/.env
JWT_SECRET=your-long-jwt-secret-key
JWT_EXPIRES_IN=3600
REDIS_URL=redis
REDIS_PORT=6379
REDIS_PASSWORD=your-redis-password
REDIS_DB=1
AUTH_PORT=4000
MEMBER_SERVICE_URL=http://fastify-member-server:5000
MEMBER_SERVICE_TIMEOUT=5000
AUTH_BASIC_KEY=your-auth-basic-key
NODE_ENV=development
```

**Member Server 설정**
```bash
# fastify-member-server/.env
POSTGRES_PASSWORD=your-postgres-password
POSTGRES_DB=fastify_member_db
TZ=Asia/Seoul
NODE_ENV=production
DATABASE_URL=postgresql://postgres:your-postgres-password@db:5432/fastify_member_db
REDIS_URL=redis
REDIS_PORT=6379
REDIS_PASSWORD=your-redis-password
REDIS_DB=0
```

**Product Server 설정**

`product-domain-server/.env.template`을 복사해서 작성합니다. 같은 파일을 `product-db` 컨테이너도 사용합니다.
```bash
# product-domain-server/.env
DB_HOST=product-db
DB_PORT=5432
POSTGRES_DB=product_db
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your-postgres-password
PORT=3002
NODE_ENV=development
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
AWS_REGION=ap-northeast-2
S3_BUCKET_NAME=your-bucket-name
ALLOWED_FILE_TYPES=jpg,jpeg,png,webp,gif
MAX_FILE_SIZE=5242880
API_PREFIX=api/v1
CDN_DOMAIN=https://your-cdn-domain
```

**Frontend 설정**
```bash
# ecommerce-app/.env
KONG_GATEWAY_URL=http://kong:8000
AUTH_SERVICE_URL=http://koa-auth-server:4000
AUTH_SERVICE_TIMEOUT=5000
AUTH_BASIC_KEY=your-auth-basic-key
NODE_ENV=development
BYPASS_AUTH=true
AUTH_PREFIX=/api/auth
NEXT_PUBLIC_CDN_DOMAIN=https://your-cloudflare-workers-domain
PROXY_SERVER_URL=http://localhost:9000
NEXT_PUBLIC_PROXY_API_URL=http://localhost:9000
NEXT_PUBLIC_ROUTE_URL=http://localhost:3000
NEXT_PUBLIC_STATIC_URL=http://localhost:3000
```

4. **Docker Compose 실행**
```bash
docker-compose up --build
```

리소스 사양별(최저 사양/프로덕션) 실행 방법은 [Docker 최적화 가이드](../README-DOCKER.md)를 참고하세요.
