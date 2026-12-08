# API 사용 예시

[← README로 돌아가기](../README.md)

> **포트 안내**: 개발 구성(`docker-compose up`)에서는 Auth 4000, Member 5000, BFF 3001, Product 3002가 호스트로 노출되지만 Kong(8000)은 노출되지 않습니다. 아래 `localhost:8000` 예시를 실행하려면 `docker-compose.override.yml`의 Kong `ports` 주석을 해제하거나 프로덕션 구성(`docker-compose.prod.yml`)을 사용하세요.

## 1. 사용자 인증
```bash
# 로그인 (Basic 인증 헤더 포함)
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -H "Authorization: Basic $(echo -n 'your-auth-basic-key' | base64)" \
  -d '{"email": "test@example.com", "password": "password123"}'
```

## 2. Kong Gateway를 통한 API 호출
```bash
# BFF 서버 호출 (홈페이지 데이터 집계)
curl http://localhost:8000/api/home \
  -H "Authorization: Bearer your-jwt-token" \
  -H "X-Idempotency-Key: unique-key-123"

# 회원 서비스 직접 호출
curl http://localhost:8000/api/members \
  -H "Authorization: Bearer your-jwt-token" \
  -H "X-Idempotency-Key: unique-key-456"
```

## 3. 상품 생성 (BFF 경유, 2단계 워크플로우)

- 단일 요청(multipart/form-data)을 BFF로 전송하면, BFF가 내부적으로 다음을 수행합니다.
  1) 이미지 업로드(`/products/images`) → S3 업로드 후 URL 수집
  2) 상품 생성(`/products`, JSON) 시 수집된 `imageUrls` 포함하여 상품 도메인 서버 호출

```bash
curl -X POST http://localhost:8000/api/products \
  -H "Authorization: Bearer your-jwt-token" \
  -H "X-Idempotency-Key: unique-key-789" \
  -F "name=샘플 상품" \
  -F "description=설명" \
  -F "price=10000" \
  -F "originalPrice=15000" \
  -F "categoryId=1" \
  -F "sellerId=seller-001" \
  -F "images=@./path/to/image1.webp" \
  -F "images=@./path/to/image2.webp"
```

응답 예시:

```json
{
  "productId": 123,
  "imageUrls": [
    "https://<cdn-or-s3>/products/123/....webp",
    "https://<cdn-or-s3>/products/123/....webp"
  ],
  "message": "상품이 성공적으로 등록되었습니다."
}
```

## 4. 직접 서비스 호출 (개발/테스트용)
```bash
# Auth 서버 직접 호출
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -H "Authorization: Basic $(echo -n '${AUTH_BASIC_KEY}' | base64)" \
  -d '{"email": "test@example.com", "password": "password123"}'

# Member 서버 직접 호출
curl http://localhost:5000/api/members \
  -H "Authorization: Bearer your-jwt-token"

# BFF 서버 직접 호출 (데이터 집계 확인)
curl http://localhost:3001/api/home \
  -H "Authorization: Bearer your-jwt-token"
```
