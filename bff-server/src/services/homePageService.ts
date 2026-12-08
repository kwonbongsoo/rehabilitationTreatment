import * as fs from 'fs';
import * as path from 'path';
import { BaseError, ErrorCode } from '@ecommerce/common';
import { ProductDomainCategory, ProductDomainProduct } from '../types';
import productDomainClient from '../clients/productDomainClient';
import { RawBannerData, RawPromotionData, RawReviewData } from '../types/homePageTypes';
import { TAGS_COLORS } from '../types/common';

// 홈 화면을 구성하는 UI 컴포넌트 한 개
interface HomeComponent<TData> {
  id: string;
  type: string;
  title?: string;
  visible: boolean;
  data: TData;
}

interface BannerSlide {
  id: number;
  src: string;
  alt: string;
  link: string;
  title: string;
  description: string;
  backgroundColor: string;
}

interface HomeCategory {
  id: number;
  name: string;
  slug: string;
  iconCode: string;
  isActive: boolean;
  products: never[];
  link: string;
}

interface HomeProduct {
  id: number;
  name: string;
  price: number;
  mainImage: string;
  rating: number;
  reviewCount: number;
  description: string;
  isNew: boolean;
  tags: Array<{ name: string; color: string }>;
  discount?: number;
  originalPrice?: number;
}

interface PromotionData {
  title: string;
  description: string;
  link: string;
  buttonText: string;
}

interface HomeReview {
  id: number;
  name: string;
  initials: string;
  rating: number;
  text: string;
  product: string;
}

class HomePageService {
  private readonly dataPath: string;

  constructor() {
    // Docker 환경: /app/bff-server/dist/services -> /app/bff-server/dist/data
    // 로컬 환경: /app/bff-server/src/services -> /app/bff-server/src/data
    const defaultPath = path.join(__dirname, '../data');

    // 파일 존재 여부 확인
    if (fs.existsSync(defaultPath) && fs.existsSync(path.join(defaultPath, 'products.json'))) {
      this.dataPath = defaultPath;
    } else {
      // 대안 경로들 시도
      const fallbackPaths = [
        path.join(process.cwd(), 'dist/data'),
        path.join(process.cwd(), 'src/data'),
        path.join(__dirname, '../../src/data'),
      ];

      this.dataPath =
        fallbackPaths.find(
          (p) => fs.existsSync(p) && fs.existsSync(path.join(p, 'products.json')),
        ) || defaultPath;
    }

    if (process.env.NODE_ENV === 'development') {
      console.info(`🔍 Data path resolved to: ${this.dataPath}`);
      console.info(
        `✅ products.json exists: ${fs.existsSync(path.join(this.dataPath, 'products.json'))}`,
      );
    }
  }

  // 메인 메서드: 모든 데이터를 변환하여 홈페이지 데이터 반환
  public async getHomePageData(): Promise<{ components: Array<HomeComponent<unknown>> }> {
    try {
      // Product domain에서 데이터 가져오기
      const [rawBanners, domainCategories, products, rawPromotions, rawReviews] = await Promise.all(
        [
          this.getRawBannerData(),
          this.getCategoriesFromProductDomain(),
          this.getProductsFromProductDomain(),
          this.getRawPromotionData(),
          this.getRawReviewData(),
        ],
      );

      const components: Array<HomeComponent<unknown>> = [];

      // 배너 컴포넌트
      const bannerComponent = this.transformBannerData(rawBanners);
      if (bannerComponent.data.slides.length > 0) {
        components.push(bannerComponent);
      }

      // 카테고리 컴포넌트
      const categoryComponent = this.transformCategoryData(domainCategories);
      if (categoryComponent.data.categories.length > 0) {
        components.push(categoryComponent);
      }

      // 추천 상품 컴포넌트
      const featuredProductComponent = this.transformProductData(
        products,
        'featuredProducts-1',
        'featuredProducts',
        '추천 상품',
      );

      if (featuredProductComponent.data.products.length > 0) {
        components.push(featuredProductComponent);
      }

      // 프로모션 컴포넌트
      const promotionComponent = this.transformPromotionData(rawPromotions);
      if (promotionComponent) {
        components.push(promotionComponent);
      }

      // 신상품 컴포넌트
      const newArrivalsComponent = this.transformProductData(
        products,
        'newArrivals-1',
        'newArrivals',
        '신상품',
      );

      if (newArrivalsComponent.data.products.length > 0) {
        components.push(newArrivalsComponent);
      }

      // 리뷰 컴포넌트
      const reviewComponent = this.transformReviewData(rawReviews);
      if (reviewComponent.data.reviews.length > 0) {
        components.push(reviewComponent);
      }

      return {
        components,
      };
    } catch (error) {
      if (error instanceof BaseError) {
        throw error;
      }
      throw new BaseError(
        ErrorCode.INTERNAL_ERROR,
        'Failed to generate home page data',
        { context: error instanceof Error ? error.message : 'Unknown error' },
        500,
      );
    }
  }

  // JSON 파일 읽기 헬퍼 메서드
  private readJsonFile<T>(fileName: string): T {
    try {
      const filePath = path.join(this.dataPath, fileName);
      if (process.env.NODE_ENV === 'development') {
        console.info(`Attempting to read file: ${filePath}`);
      }
      const fileContent = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(fileContent);
    } catch (error) {
      console.error(`Error reading file ${fileName} from ${this.dataPath}:`, error);
      throw new BaseError(
        ErrorCode.FILE_READ_ERROR,
        `Failed to read ${fileName}`,
        { context: error instanceof Error ? error.message : 'Unknown error' },
        500,
      );
    }
  }

  // Product Domain API 호출 메서드들
  private async getCategoriesFromProductDomain(): Promise<ProductDomainCategory[]> {
    return await productDomainClient.getCategories();
  }

  private async getProductsFromProductDomain(): Promise<ProductDomainProduct[]> {
    const response = await productDomainClient.getProducts({ page: 1, limit: 20 });
    return response.products || [];
  }

  private getRawBannerData(): RawBannerData[] {
    return this.readJsonFile<RawBannerData[]>('banners.json');
  }

  private getRawPromotionData(): RawPromotionData[] {
    return this.readJsonFile<RawPromotionData[]>('promotions.json');
  }

  private getRawReviewData(): RawReviewData[] {
    return this.readJsonFile<RawReviewData[]>('reviews.json');
  }

  private transformBannerData(rawData: RawBannerData[]): HomeComponent<{ slides: BannerSlide[] }> {
    return {
      id: 'banner-1',
      type: 'banner',
      visible: true,
      data: {
        slides: rawData
          .filter((item) => item.isActive)
          .sort((a, b) => a.order - b.order)
          .map((item) => ({
            id: item.id,
            src: item.imageUrl,
            alt: item.altText,
            link: item.linkUrl,
            title: item.title,
            description: item.description,
            backgroundColor: item.backgroundColor,
          })),
      },
    };
  }

  private transformCategoryData(
    domainCategories: ProductDomainCategory[],
  ): HomeComponent<{ categories: HomeCategory[] }> {
    const categories = domainCategories
      .filter((item) => item.isActive)
      .map((item) => ({
        id: item.id,
        name: item.name,
        slug: item.slug,
        iconCode: item.iconCode || '📦',
        isActive: item.isActive,
        products: [],
        link: `/categories?category=${encodeURIComponent(item.id)}`,
      }));

    return {
      id: 'categories-1',
      type: 'categories',
      title: '카테고리',
      visible: true,
      data: {
        categories: [
          // "전체" 카테고리를 맨 앞에 추가
          {
            id: 0,
            name: '전체',
            slug: 'all',
            iconCode: '👕',
            isActive: true,
            products: [],
            link: '/categories',
          },
          ...categories,
        ],
      },
    };
  }

  private transformProductData(
    domainProducts: ProductDomainProduct[],
    id: string,
    type: string,
    title: string,
  ): HomeComponent<{ products: HomeProduct[] }> {
    // 상품 타입에 따라 다른 필터링 로직 적용
    let filteredProducts: ProductDomainProduct[];

    switch (type) {
      case 'featuredProducts':
        // 추천 상품: isFeatured가 true인 상품들
        filteredProducts = domainProducts.filter((item) => item.isFeatured);
        break;
      case 'newArrivals':
        // 신상품: isNew가 true인 상품들
        filteredProducts = domainProducts.filter((item) => item.isNew);
        break;
      default:
        // 기본값: 모든 상품
        filteredProducts = domainProducts;
        break;
    }

    return {
      id,
      type,
      title,
      visible: true,
      data: {
        products: filteredProducts.map((item) => ({
          id: item.id,
          name: item.name,
          price: item.price,
          mainImage: item.mainImage,
          rating: item.averageRating,
          reviewCount: item.reviewCount,
          description: item.description,
          // isNew 상태도 포함
          isNew: item.isNew,
          tags: [
            ...(item.isNew ? [{ name: 'NEW', color: TAGS_COLORS.NEW }] : []),
            ...(item.isFeatured ? [{ name: '추천', color: TAGS_COLORS.RECOMMENDED }] : []),
            ...(item.discountPercentage > 0 ? [{ name: '할인', color: TAGS_COLORS.DISCOUNT }] : []),
          ].filter(Boolean),
          // 할인이 있을 때만 discount 속성 추가
          ...(item.discountPercentage > 0 && {
            discount: item.discountPercentage,
            originalPrice: Math.round(item.price / (1 - item.discountPercentage / 100)),
          }),
        })),
      },
    };
  }

  private transformPromotionData(rawData: RawPromotionData[]): HomeComponent<PromotionData> | null {
    const activePromotion = rawData.find((item) => item.isActive);
    if (!activePromotion) return null;

    return {
      id: 'promotion-1',
      type: 'promotion',
      visible: true,
      data: {
        title: activePromotion.title,
        description: activePromotion.description,
        link: activePromotion.linkUrl,
        buttonText: activePromotion.buttonText,
      },
    };
  }

  private transformReviewData(rawData: RawReviewData[]): HomeComponent<{ reviews: HomeReview[] }> {
    return {
      id: 'reviews-1',
      type: 'reviews',
      title: '고객 후기',
      visible: true,
      data: {
        reviews: rawData
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, 3)
          .map((item) => {
            const name = item.customerName ?? '';
            const nameWords = name.split('');
            const initials =
              nameWords.length >= 2 ? `${nameWords[0]}${nameWords[1]}` : `${nameWords[0] ?? ''}K`;

            return {
              id: item.id,
              name: item.customerName,
              initials,
              rating: item.rating,
              text: item.comment,
              product: item.productName,
            };
          }),
      },
    };
  }
}

export default new HomePageService();
