# Kong BFF 서버 엔드포인트별 캐싱

[← README로 돌아가기](../README.md)

## 캐시 구성

| 엔드포인트 | 캐시 TTL | 최대 크기 | 웜업 주기 | 설명 | 캐싱 이유 |
|------------|----------|-----------|-----------|------|----------|
| `/api/home` | 5분 | 2MB | 4분 30초 | 홈페이지 컴포넌트 데이터 | BFF에서 집계된 비즈니스 데이터 |
| `/api/categories` | 5분 | 1MB | 4분 30초 | 카테고리 및 상품 목록 | BFF에서 집계된 상품 카탈로그 |

## 캐시 동작 방식

### 일반 요청 (X-Cache-Refresh 없음)
```mermaid
sequenceDiagram
    participant Client
    participant Kong
    participant Redis
    participant BFF

    Client->>Kong: GET /api/home
    Kong->>Redis: 캐시 조회
    alt 캐시 HIT
        Redis-->>Kong: 캐시된 데이터 반환
        Kong-->>Client: 즉시 응답 (X-Cache-Status: HIT)
    else 캐시 MISS
        Kong->>BFF: 원본 데이터 요청
        BFF-->>Kong: 응답 데이터
        Kong->>Redis: 비동기 캐시 저장 (TTL: 300s)
        Kong-->>Client: 응답 (X-Cache-Status: MISS)
    end
```

### 웜업 요청 (X-Cache-Refresh: true)
```mermaid
sequenceDiagram
    participant WarmUp
    participant Kong
    participant Redis
    participant BFF

    WarmUp->>Kong: GET /api/home<br/>X-Cache-Refresh: true
    Note over Kong: 캐시 조회 건너뛰기
    Kong->>BFF: 원본 데이터 요청
    BFF-->>Kong: 최신 응답 데이터
    Kong->>Redis: 새로운 캐시 저장 (TTL: 300s)
    Kong-->>WarmUp: 응답 (X-Cache-Status: MISS)
```

## 캐시 키 구조
```
cache:GET:/api/home
cache:GET:/api/categories
```

## 캐시 정책
1. **쿼리 파라미터 무시**: 쿼리 파라미터와 상관없이 동일한 데이터를 내려주는 엔드포인트만 캐시
2. **비즈니스 데이터 우선**: 사용자별 개인화 데이터는 CSR로 분리하고, 명확한 비즈니스 데이터만 캐싱
   - **캐시 대상**: 상품 목록, 카테고리, 프로모션 정보 등
   - **캐시 제외**: 장바구니, 위시리스트, 개인 추천 등 (CSR 처리)
3. **BFF 집계 데이터 캐싱**: 여러 마이크로서비스에서 수집하여 집계한 데이터를 캐시
   - **효과**: 마이크로서비스 간 호출 비용 절약 및 응답 속도 향상
   - **예시**: `/api/home`은 배너, 카테고리, 상품, 리뷰 등 여러 서비스 데이터 집계

## 모니터링 헤더
- `X-Cache-Status`: HIT | MISS
- `X-Cache-Key`: 실제 캐시 키
- `X-Cache-Age`: 캐시 생성 후 경과 시간 (초)
- `X-Cache-TTL`: 캐시 TTL 설정값 (초)
