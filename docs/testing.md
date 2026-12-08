# 테스트 구현 현황

[← README로 돌아가기](../README.md)

![이커머스앱 테스트코드](../test.png)

본 프로젝트는 포괄적인 테스트 전략을 통해 **코드 품질과 안정성을 보장**합니다.

## 테스트 프레임워크 및 도구
- **Jest**: 단위 테스트 및 통합 테스트 프레임워크
- **React Testing Library**: React 컴포넌트 테스트
- **TypeScript**: 타입 안전성 및 개발 시 에러 감지
- **Mocking**: API 호출 및 외부 의존성 모킹

## 서버 사이드 테스트

### Auth Server (Koa.js)
- **에러 미들웨어 테스트** (`errorMiddleware.test.ts`)
  - BaseError, AuthenticationError, 알 수 없는 에러 처리 검증
  - HTTP 상태 코드 및 에러 응답 형식 정확성 확인
  - 토큰 검증 실패 시나리오 테스트

### Member Server (Fastify)
- **회원 컨트롤러 테스트** (`memberController.test.ts`)
  - 회원 생성, 조회, 수정 성공/실패 시나리오
  - ValidationError 처리 검증
  - 싱글톤 패턴 구현 테스트
  - Mock 기반 서비스 레이어 격리 테스트

## 클라이언트 사이드 테스트 (Next.js)

### 공통 컴포넌트
- **Button 컴포넌트** (`Button.test.tsx`): 기본 버튼 기능 및 이벤트 처리
- **Modal 컴포넌트** (`Modal.test.tsx`): 모달 열림/닫힘 상태 관리
- **Form 컴포넌트** (`Form.test.tsx`): 폼 검증 및 제출 플로우
- **ProductCard 컴포넌트** (`ProductCard.test.tsx`): 상품 카드 렌더링
- **ProductGrid 컴포넌트** (`ProductGrid.test.tsx`): 상품 목록 표시
- **Rating 컴포넌트** (`Rating.test.tsx`): 별점 평가 시스템

### 인증 도메인
- **LoginForm** (`LoginForm.test.tsx`): 로그인 폼 검증 및 제출
- **RegisterForm** (`RegisterForm.test.tsx`): 회원가입 폼 처리
- **ForgotPasswordForm** (`ForgotPasswordForm.test.tsx`): 비밀번호 재설정

### 상품 도메인
- **상품 폼 관련**:
  - `useProductForm.test.ts`: 상품 등록 폼 상태 관리
  - `useProductFormData.test.ts`: 폼 데이터 처리 로직
  - `useProductOptions.test.ts`: 상품 옵션 관리
  - `useProductCategories.test.ts`: 카테고리 선택 로직
  - `useProductSpecifications.test.ts`: 상품 사양 관리
  - `useProductSubmission.test.ts`: 상품 등록 제출 플로우

- **상품 이미지 관리**:
  - `useProductImages.test.ts`: 이미지 업로드 및 미리보기
  - `useProductImages.compression.test.ts`: **이미지 압축 기능 상세 테스트**

### 🛒 장바구니 도메인
- **useCartActions.test.ts**: 장바구니 추가/제거/수정 액션
- **CartApiService.test.ts**: 장바구니 API 서비스 로직

### 홈 도메인
- **homeService.test.ts**: 홈페이지 데이터 로딩 서비스

### 카테고리 도메인
- **categoriesService.test.ts**: 카테고리 관리 서비스

### 유틸리티 및 인프라
- **Validation** (`validation.test.ts`): 데이터 검증 유틸리티
- **Formatters** (`formatters.test.ts`): 데이터 포맷팅 함수들
- **Error Handling** (`errorHandling.test.ts`): 에러 처리 유틸리티
- **Notifications** (`notifications.test.ts`): 알림 시스템
- **Product Utils** (`productUtils.test.ts`): 상품 관련 유틸리티

### 커스텀 훅
- **useErrorHandler.test.ts**: 에러 처리 훅
- **useIdempotentMutation.test.ts**: 멱등성 보장 뮤테이션 훅
- **useFormState.test.ts**: 폼 상태 관리 훅

### API 및 서버 통신
- **kongApiClient.test.ts**: Kong Gateway API 클라이언트
- **Server 유틸리티**:
  - `errorHandler.test.ts`: 서버 에러 처리
  - `headerBuilder.test.ts`: HTTP 헤더 구성
  - `serverActionErrorHandler.test.ts`: 서버 액션 에러 처리

### 프록시 서버
- **error-handling.test.ts**: 프록시 서버 에러 처리 로직

## 테스트 커버리지 특징

✅ **포괄적 도메인 커버리지**: 인증, 상품, 장바구니, 홈, 카테고리 모든 주요 도메인<br>
✅ **계층별 테스트**: 컴포넌트, 훅, 서비스, 유틸리티 모든 계층<br>
✅ **에러 시나리오**: 정상 케이스뿐만 아니라 에러 상황까지 검증<br>
✅ **API 통신**: 실제 API 호출을 모킹하여 네트워크 레이어 테스트<br>
✅ **타입 안전성**: TypeScript와 함께 컴파일 타임 에러 감지<br>

## 통합 테스트 시나리오
```bash
# 1. Auth 서버 로그인 테스트
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -H "Authorization: Basic $(echo -n '${AUTH_BASIC_KEY}' | base64)" \
  -d '{"email": "test@example.com", "password": "password123"}'

# 2. Kong Gateway를 통한 BFF 호출
TOKEN="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." # 위에서 받은 토큰
curl http://localhost:8000/api/home \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Idempotency-Key: test-key-1"

# 3. 멱등성 테스트 (같은 키로 재요청)
curl http://localhost:8000/api/home \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Idempotency-Key: test-key-1"

# 4. Member 서비스 테스트
curl http://localhost:8000/api/members \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Idempotency-Key: test-key-2"
```

## 테스트 실행 방법
```bash
# 전체 테스트 실행
npm test

# 특정 도메인 테스트
npm test -- --testPathPattern="domains/product"

# 커버리지 리포트 생성
npm run test:coverage

# Watch 모드로 테스트
npm run test:watch
```

## 관련 문서

- [멱등성(중복 클릭 방지) 테스트 가이드](../IDEMPOTENCY_TEST_GUIDE.md)
