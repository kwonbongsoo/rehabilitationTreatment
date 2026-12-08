
# =========================================
# 공통 패키지 빌드 스테이지
# =========================================
FROM node:22-alpine AS common-builder
WORKDIR /common
COPY common/package*.json ./
RUN npm ci
COPY common/src ./src
COPY common/tsconfig.json ./
COPY common/tsconfig.base.json ./
RUN npm run build

# =========================================
# 빌드 스테이지
# =========================================

# Node.js LTS 이미지 사용
FROM node:22-alpine AS builder

# 앱 디렉토리 생성
WORKDIR /app

COPY ecommerce-app/package*.json ./

RUN npm ci

# 빌드된 common 패키지를 node_modules에 복사
COPY --from=common-builder /common ./node_modules/@ecommerce/common

RUN rm -rf ./.next/cache

# Next.js 빌드에 필요한 소스만 복사
COPY ecommerce-app/public ./public
COPY ecommerce-app/src ./src
COPY ecommerce-app/next.config.ts ./
COPY ecommerce-app/tsconfig.json ./
COPY ecommerce-app/tsconfig.base.json ./
COPY ecommerce-app/.env ./

# 빌드 시 환경변수 설정 (assetPrefix, images.path 에 빌드 시점에 반영됨)
# - 기본값: 브라우저가 3000 포트에서 정적 자산을 직접 받음 (개발/최저 사양)
# - 프로덕션: docker-compose.prod.yml 이 빈 값을 넘겨 페이지와 같은 출처에서 받게 함
ARG NEXT_PUBLIC_STATIC_URL=http://localhost:3000
ENV NEXT_PUBLIC_STATIC_URL=$NEXT_PUBLIC_STATIC_URL

# 브라우저가 호출하는 API 주소 (클라이언트 번들에 빌드 시점에 인라인됨)
# - 기본값: 프록시 서버 9000 포트 직접 호출 (개발/최저 사양)
# - 프로덕션: 빈 값을 넘겨 페이지와 같은 출처(nginx)로 상대 경로 호출
ARG NEXT_PUBLIC_PROXY_API_URL=http://localhost:9000
ENV NEXT_PUBLIC_PROXY_API_URL=$NEXT_PUBLIC_PROXY_API_URL

# 빌드 (생략 가능, 필요시 추가)
RUN npm run build
# =========================================
# 실행 스테이지
# =========================================
FROM node:22-alpine AS run

WORKDIR /app

# 빌드된 파일 복사
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

# Next.js 15의 standalone 모드에서 정적 파일을 올바른 위치에 복사
# Static files are already copied above to ./.next/static
COPY --from=builder /app/.next/static ./_next/static

# 빌드된 common 패키지를 복사 (runtime에서도 필요할 수 있음)
COPY --from=common-builder /common ./node_modules/@ecommerce/common

# 모니터링 메트릭 파일 복사 (글로벌 경로에서)
COPY monitoring/application-metrics/nextjs-metrics.mjs ./monitoring/

# 앱 실행 (포트는 실제 앱 포트에 맞게 수정)
EXPOSE 3000
CMD ["node", "server.js"]

# docker build -t front .
# docker run -p 3000:3000 --env-file .env front
