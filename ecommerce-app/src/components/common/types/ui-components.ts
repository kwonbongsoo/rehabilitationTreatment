export type UIComponentType =
  | 'banner'
  | 'categories'
  | 'featuredProducts'
  | 'newArrivals'
  | 'promotion'
  | 'reviews'
  | 'brands'
  | 'categoryGrid'
  | 'productFilters'
  | 'productGrid';

// 공통 인터페이스
export interface BaseUIComponent {
  id: string;
  type: UIComponentType;
  title?: string;
  visible: boolean;
}

// 배너 컴포넌트 타입
export interface BannerComponent extends BaseUIComponent {
  type: 'banner';
  data: {
    slides: Array<{
      id: number;
      src: string;
      alt: string;
      link: string;
      title?: string;
      description?: string;
      backgroundColor?: string;
    }>;
  };
}

import { Category } from '@/domains/category/types/categories';
import { Product } from '@/domains/product';

// 카테고리 컴포넌트 타입
export interface CategoriesComponent extends BaseUIComponent {
  type: 'categories';
  data: {
    categories: Category[];
  };
}

// 추천 상품 컴포넌트 타입
export interface FeaturedProductsComponent extends BaseUIComponent {
  type: 'featuredProducts';
  data: {
    products: Product[];
  };
}

// 신상품 컴포넌트 타입
export interface NewArrivalsComponent extends BaseUIComponent {
  type: 'newArrivals';
  data: {
    products: Product[];
  };
}

// 프로모션 컴포넌트 타입
export interface PromotionComponent extends BaseUIComponent {
  type: 'promotion';
  data: {
    title: string;
    description: string;
    link: string;
    buttonText: string;
  };
}

// 리뷰 컴포넌트 타입
export interface ReviewsComponent extends BaseUIComponent {
  type: 'reviews';
  data: {
    reviews: Array<{
      id: number;
      name: string;
      initials: string;
      rating: number;
      text: string;
      product: string;
    }>;
  };
}

// 브랜드 컴포넌트 타입
export interface BrandsComponent extends BaseUIComponent {
  type: 'brands';
  data: {
    logos: Array<{
      id: number;
      name: string;
      image?: string;
    }>;
  };
}

// 카테고리 그리드 컴포넌트 타입
export interface CategoryGridComponent extends BaseUIComponent {
  type: 'categoryGrid';
  data: {
    categories: Array<{
      id: number;
      link: string;
      name: string;
      slug: string;
      iconCode: string;
      order: number;
      isActive: boolean;
      products: Product[];
    }>;
  };
}

// 상품 필터 컴포넌트 타입 (필터와 정렬 옵션 통합)
export interface ProductFiltersComponent extends BaseUIComponent {
  type: 'productFilters';
  data: {
    filterOptions: Array<{
      value: string;
      label: string;
    }>;
    sortOptions: Array<{
      value: string;
      label: string;
    }>;
  };
}

// 상품 그리드 컴포넌트 타입
export interface ProductGridComponent extends BaseUIComponent {
  type: 'productGrid';
  data: {
    allProducts: Product[];
  };
}

// UI 컴포넌트 통합 타입
export type UIComponent =
  | BannerComponent
  | CategoriesComponent
  | FeaturedProductsComponent
  | NewArrivalsComponent
  | PromotionComponent
  | ReviewsComponent
  | BrandsComponent
  | CategoryGridComponent
  | ProductFiltersComponent
  | ProductGridComponent;
