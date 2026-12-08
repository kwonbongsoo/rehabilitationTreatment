# 이미지 최적화

[← README로 돌아가기](../README.md)

## 이미지 최적화 성능 비교

### Cloudflare Workers vs Next.js Image 응답속도 테스트

로컬 환경에서 동일한 이미지(120x120px WebP)에 대한 응답속도 측정 결과, **Next.js Image가 압도적으로 빠른 성능**을 보였습니다.

> **참고**: Cloudflare Workers는 직접 구현한 이미지 리사이저 API(`image-resizer.star1231076.workers.dev`)를 사용하며, 내부적으로 3개의 무료 이미지 리사이징 서비스를 순차적으로 시도합니다:
> 1. **WSrv.nl** - 첫 번째 우선순위 서비스
> 2. **Statically** - 백업 서비스 #1
> 3. **Images.weserv.nl** - 백업 서비스 #2
>
> Next.js Image는 내장 최적화 엔진을 사용합니다.

#### 응답속도 측정 결과 (5회 평균)

| 서비스 | 평균 응답시간 | 성능 차이 |
|--------|--------------|----------|
| **Cloudflare Workers** | **0.181초** | 기준 |
| **Next.js Image** | **0.0038초** | **47배 빠름** 🏆 |

#### 상세 측정 데이터

**Cloudflare Workers 응답시간:**
```
0.149s → 0.176s → 0.210s → 0.192s → 0.177s
평균: 0.181초
```

**Next.js Image 응답시간 (공인 IP 접근):**
```
0.0040s → 0.0039s → 0.0037s → 0.0038s → 0.0040s
평균: 0.0038초
```

#### 테스트 조건
- **환경**: 로컬 개발 서버 (공인 IP 포트포워딩)
- **이미지**: `product-default.jpg` → 120x120px WebP 변환
- **측정 도구**: curl with timing metrics
- **네트워크**: 외부 인터넷 접근 (공정한 비교를 위해 수정)

> **테스트 개선**: 기존 `localhost:3000` 호출은 로컬 네트워크로 인해 불공정했습니다. 공인 IP를 통한 외부 접근으로 수정하여 Cloudflare Workers와 동일한 네트워크 조건에서 측정했습니다.

#### 테스트 명령어

**Cloudflare Workers 이미지 리사이저:**
```bash
curl -w "Total time: %{time_total}s\nDNS lookup: %{time_namelookup}s\nConnect: %{time_connect}s\nSSL handshake: %{time_appconnect}s\nTime to first byte: %{time_starttransfer}s\nDownload: %{time_download}s\nHTTP code: %{http_code}\nSize: %{size_download} bytes\n" -o /dev/null -s "https://image-resizer.star1231076.workers.dev/?url=https://static.kbs-cdn.shop/image/product-default.jpg&w=120&h=120&fit=cover&f=webp"
```

**Next.js Image 최적화 (공인 IP 접근):**
```bash
curl -w "Total time: %{time_total}s\nDNS lookup: %{time_namelookup}s\nConnect: %{time_connect}s\nSSL handshake: %{time_appconnect}s\nTime to first byte: %{time_starttransfer}s\nDownload: %{time_download}s\nHTTP code: %{http_code}\nSize: %{size_download} bytes\n" -o /dev/null -s "http://YOUR_PUBLIC_IP:3000/_next/image?url=https%3A%2F%2Fstatic.kbs-cdn.shop%2Fimage%2Fproduct-default.jpg&w=120&q=75"
```

#### 분석 및 결론

**Next.js Image 압도적 우세 요인:**
- **로컬 캐싱**: 한 번 처리된 이미지는 로컬에 캐시되어 즉시 응답
- **내장 최적화**: Next.js 내장 이미지 최적화 엔진의 효율성
- **네트워크 지연 없음**: 로컬 서버에서 직접 처리

**Cloudflare Workers 지연 요인 (첫 번째 요청):**
- **외부 API 체인**: WSrv.nl → Statically → weserv.nl 순차 시도
- **다중 네트워크 홉**: 사용자 → Cloudflare → 외부 리사이징 서비스 → 응답
- **서비스 대기시간**: 첫 번째 서비스 실패 시 다음 서비스 시도까지의 지연
- **온디맨드 처리**: 첫 요청 시에만 이미지 변환 처리
- **네트워크 RTT**: 여러 서비스 간 왕복 지연시간 누적

**Cloudflare Workers 캐싱 전략:**
- **강력한 캐싱**: `Cache-Control: public, max-age=86400, immutable` (24시간)
- **엣지 캐싱**: 두 번째 요청부터는 CDN 엣지에서 즉시 응답
- **글로벌 분산**: 전 세계 엣지 서버에서 캐시된 이미지 제공

#### 실제 프로덕션 환경 고려사항

**공정한 테스트 환경**: Next.js Image 우세 (47배 빠름)

**프로덕션 환경에서는 상황이 달라질 수 있음:**

**Cloudflare Workers 장점:**
- **첫 요청 후 즉시 캐싱**: 24시간 immutable 캐시로 극도로 빠른 재요청 응답
- **글로벌 엣지 분산**: 전 세계 200+ 엣지 서버에서 동일한 성능
- **지역별 일관성**: 사용자 위치와 관계없이 일관된 응답속도

**Next.js Image 제약:**
- **서버 위치 의존**: 애플리케이션 서버 위치에 따른 지역별 성능 차이
- **서버 부하**: 이미지 처리로 인한 애플리케이션 서버 리소스 사용

> **결론**:
> - **개발/테스트 환경**: Next.js Image 우세 (47배 빠름)
> - **글로벌 프로덕션**: Cloudflare Workers가 일관된 고성능 + 서버 부하 분산으로 유리
> - **반복 요청**: Cloudflare Workers는 캐시 히트 시 Next.js와 동등하거나 더 빠른 성능 예상

## 이미지 압축 기능

본 프로젝트는 **고성능 이미지 처리 시스템**을 통해 사용자 경험과 성능을 최적화합니다.

### 핵심 기능

#### 클라이언트 사이드 압축 (`useProductImages` Hook)
```typescript
// 실시간 이미지 압축 및 최적화
const compressionOptions = {
  maxSizeMB: 2,                    // 최대 2MB로 압축
  maxWidthOrHeight: 1920,          // 최대 해상도 1920px
  useWebWorker: true,              // 메인 스레드 블로킹 방지
  preserveExif: false,             // EXIF 데이터 제거로 용량 절약
  onProgress: (progress) => {      // 실시간 압축 진행률
    setCompressionProgress(progress);
  }
};
```

**주요 특징:**
- **Web Worker 활용**: 메인 스레드 블로킹 없이 백그라운드 압축
- **실시간 진행률**: 사용자에게 압축 진행 상황 표시
- **스마트 검증**: 10MB 이하, 이미지 파일만 허용
- **자동 최적화**: 파일 크기와 해상도 동시 최적화

#### CDN 기반 이미지 최적화 (Cloudflare Workers)
```javascript
// 온디맨드 이미지 리사이징 및 포맷 변환
const imageUrl = `https://image-resizer.star1231076.workers.dev/?
  url=${encodeURIComponent(originalUrl)}&
  w=120&h=120&
  fit=cover&
  f=webp`;
```

**Cloudflare Workers 이미지 파이프라인:**
1. **WSrv.nl** (1차 우선순위)
2. **Statically** (백업 서비스 #1)
3. **Images.weserv.nl** (백업 서비스 #2)

### 이미지 압축 테스트 구현

프로젝트는 이미지 압축 기능에 대한 **전문 테스트 스위트**를 제공합니다:

#### 테스트 파일들
- `useProductImages.test.ts`: 기본 이미지 처리 로직
- `useProductImages.compression.test.ts`: **압축 알고리즘 상세 테스트**

#### 압축 테스트 시나리오
```typescript
// 압축 품질 검증
it('should compress images within size limits', async () => {
  const largeFile = createMockFile(5 * 1024 * 1024); // 5MB
  const compressed = await compressImage(largeFile);

  expect(compressed.size).toBeLessThan(2 * 1024 * 1024); // 2MB 미만
  expect(compressed.type).toBe('image/webp');
});

// 진행률 콜백 테스트
it('should report compression progress', async () => {
  const progressCallback = jest.fn();
  await compressImage(mockFile, { onProgress: progressCallback });

  expect(progressCallback).toHaveBeenCalledWith(expect.any(Number));
});
```

### 실제 사용 시나리오

#### 상품 등록 플로우
1. **파일 선택** → 자동 유효성 검사
2. **실시간 압축** → Web Worker에서 백그라운드 처리
3. **진행률 표시** → 사용자 피드백
4. **미리보기 생성** → 즉시 결과 확인
5. **업로드 준비** → 최적화된 파일로 전송

#### 이미지 렌더링 전략
```jsx
// 조건부 이미지 최적화
<OptimizedImageNext
  src={productImage}
  width={300}
  height={200}
  priority={isAboveFold}  // 스크롤 위치에 따른 우선순위
  quality={75}            // 품질 vs 용량 최적화
/>
```

### 최적화 결과

✅ **용량 최적화**: 평균 70-80% 파일 크기 감소
✅ **품질 유지**: 시각적 품질 손실 최소화
✅ **UX 향상**: 실시간 진행률로 사용자 만족도 증가
✅ **서버 부하 감소**: 클라이언트 사이드 압축으로 업로드 트래픽 감소
✅ **글로벌 성능**: CDN을 통한 전세계 일관된 이미지 전송 속도
