# 향후 계획

[← README로 돌아가기](../README.md)

## Phase 1: 현재 완료된 기능
- Kong API Gateway 구축
- BFF 서버 구현 (비즈니스 데이터 UI 데이터를 변환하는 용도)
- JWT 기반 인증 체계
- 멱등성 처리 (Redis)
- 마이크로서비스 아키텍처

## Phase 2: 성능 최적화 ✅
- [x] **Kong 성능 최적화**: 메모리 사용량 75% 감소, 로그 레벨 최적화
- [x] **웜업 시스템**: 컨테이너 시작 시 자동 웜업으로 초기 응답 속도 개선
- [x] **SSR 전환**: 홈페이지 서버사이드 렌더링으로 초기 로딩 속도 향상
- [x] **CDN 이미지 최적화**: Cloudflare Workers 기반 이미지 리사이징 및 WebP 변환
- [x] **Kong 캐싱**: Redis 기반 엔드포인트별 캐싱 전략 (simple-redis-cache 플러그인)
- [x] **BFF 응답 캐싱**: 집계된 데이터 캐싱

## Phase 3: 비즈니스 서비스 확장
- [x] **Redis 로컬화**: Redis Cloud → Local Redis 전환으로 네트워크 지연 최소화 ✅
- [x] **정적 자산 최적화**: Next.js 정적 자산 직접 접근으로 프록시 부하 분산 ✅
- [x] **Product Domain Server**: NestJS 기반 상품 및 카테고리 관리 서비스 (포트 3002) ✅
  - TypeORM + PostgreSQL 독립 데이터베이스
  - S3 이미지 업로드 서비스 통합
  - 카테고리 8개, 상품 12개 초기 데이터
  - BFF 서버 연동 완료
- [x] **메모리 릭 개선**: 이커머스 앱 프론트엔드 메모리 관리 최적화 ✅
  - 전역변수 패턴 분석 및 위험요소 식별
  - UIConfigProvider Context 패턴으로 전환
  - React 생명주기 기반 안전한 메모리 관리
  - 브라우저 CSR 환경에서 메모리 누적 방지
  - QueryClient 인스턴스 자동 cleanup 구현
<!-- - [ ] **Order Service**: 주문 관리 서비스 (포트 7000)
- [ ] **Cart Service**: Redis 기반 장바구니 서비스 (주문 서버 구현 후 작성 예정) -->

## ✅ Phase 4: 모니터링 시스템 구축 완료
- [x] **종합 메트릭 수집 시스템 구축**: 모든 마이크로서비스에서 포괄적 메트릭 수집
  - Prometheus + Grafana 기반 모니터링 스택 구축
  - 시스템 메트릭 (CPU, 메모리, 이벤트 루프 지연) 수집
  - HTTP 메트릭 (요청 수, 응답 시간, 상태 코드) 수집
  - 비즈니스 메트릭 (인증, 상품, 회원, 캐시) 수집
  - **자세한 구성**: [모니터링 시스템 가이드](../monitoring/README.md)
- [x] **실시간 대시보드**: 서비스별 전용 대시보드 및 통합 뷰
- [x] **이벤트 루프 지연 측정**: 모든 Node.js 서비스에서 성능 지표 추적
- [x] **Redis 캐시 히트율 모니터링**: 프록시 서버 캐시 성능 추적

<!-- ### Phase 5: 고급 모니터링 & 성능 테스트
- [ ] **알림 시스템 구축**: Alertmanager 기반 실시간 알림
- [ ] **분산 추적**: Jaeger를 통한 서비스 간 호출 추적
- [ ] **로그 집계**: ELK Stack 기반 중앙집중식 로깅 -->

## Phase 5: 성능 테스트 & 캐싱 전략 비교
- [ ] **Artillery.js 기반 RPS 테스트**: JavaScript 기반 정밀 부하 테스트
  - 동시 사용자 100-1000명 시나리오 구성
  - 실제 사용자 패턴 시뮬레이션 (게스트/로그인 사용자)
  - 초당 요청 수(RPS) 측정 및 분석
  - Next.js 특화 테스트 시나리오 (SSR, ISR, API Routes)
- [ ] **Artillery.js 학습 및 테스트**:
  - JavaScript 기반 부하 테스트 도구 사용 해보려 함. (기존 nGrinder, Apache Bench 경험 보유)
  - Next.js 환경에 특화된 테스트 시나리오 구성 방법 학습
- [ ] **Next.js Frontend Docker 인스턴스 최소 사양 RPS 한계 측정**:
  - Artillery.js를 통한 Next.js 프론트엔드 Docker 컨테이너 성능 한계 측정
  - CPU/메모리 제약 조건별 성능 임계점 분석
  - Docker 환경에서의 최대 처리 용량 식별
- [ ] **캐싱 전략 성능 비교**:
  - **Redis HTML 캐시** (프록시 서버): Artillery.js로 HTML 페이지 캐싱 효과 측정
  - **Next.js ISR** (Incremental Static Regeneration): ISR vs 실시간 렌더링 성능 비교
  - **BFF 엔드포인트 Redis 캐시** (Kong Gateway): API 응답 캐싱 성능 검증
- [ ] **홈페이지 & 카테고리 페이지 최적화**:
  - Artillery.js 시나리오별 응답 시간 측정
  - 캐시 히트율 및 성능 개선 효과 분석
  - 실제 사용자 워크플로우 기반 성능 테스트
  - Core Web Vitals (FCP, LCP, CLS) 측정 통합
