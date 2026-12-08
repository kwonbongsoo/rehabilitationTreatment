import categoryService from '../services/categoryService';
import productDomainClient from '../clients/productDomainClient';
import { ProductDomainCategory, ProductDomainProduct } from '../types';
import { TAGS_COLORS } from '../types/common';

jest.mock('../clients/productDomainClient', () => ({
  __esModule: true,
  default: {
    getCategories: jest.fn(),
    getProducts: jest.fn(),
  },
}));

const mockClient = productDomainClient as jest.Mocked<typeof productDomainClient>;

const category = (overrides: Partial<ProductDomainCategory> = {}): ProductDomainCategory => ({
  id: 1,
  name: '의류',
  slug: 'clothing',
  iconCode: '👕',
  order: 1,
  isActive: true,
  ...overrides,
});

const product = (overrides: Partial<ProductDomainProduct> = {}): ProductDomainProduct => ({
  id: 10,
  name: '티셔츠',
  description: '면 티셔츠',
  price: 8000,
  stock: 5,
  categoryId: 1,
  mainImage: '/images/tshirt.png',
  averageRating: 4.5,
  reviewCount: 12,
  isNew: false,
  isFeatured: false,
  discountPercentage: 0,
  images: [],
  ...overrides,
});

const mockDomain = (
  categories: ProductDomainCategory[],
  products: ProductDomainProduct[] | undefined,
): void => {
  mockClient.getCategories.mockResolvedValue(categories);
  mockClient.getProducts.mockResolvedValue({
    products,
    total: products?.length ?? 0,
    page: 1,
    limit: 20,
  } as Awaited<ReturnType<typeof productDomainClient.getProducts>>);
};

const componentsById = async (): Promise<Record<string, any>> => {
  const result = await categoryService.getCategoryPageData();
  return Object.fromEntries(result.data.components.map((c) => [c.id, c]));
};

describe('CategoryService.getCategoryPageData', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('카테고리 그리드, 필터, 상품 그리드 순서의 컴포넌트를 돌려준다', async () => {
    mockDomain([category()], [product()]);

    const result = await categoryService.getCategoryPageData();

    expect(result.success).toBe(true);
    expect(result.data.components.map((c) => [c.id, c.type, c.visible])).toEqual([
      ['category-grid', 'categoryGrid', true],
      ['product-filters', 'productFilters', true],
      ['product-grid', 'productGrid', true],
    ]);
  });

  it('상품 도메인에서 첫 페이지 20개를 요청한다', async () => {
    mockDomain([category()], [product()]);

    await categoryService.getCategoryPageData();

    expect(mockClient.getCategories).toHaveBeenCalledTimes(1);
    expect(mockClient.getProducts).toHaveBeenCalledWith({ page: 1, limit: 20 });
  });

  describe('카테고리 그리드', () => {
    it('"전체" 카테고리를 맨 앞에 넣는다', async () => {
      mockDomain([category()], [product()]);

      const { categories } = (await componentsById())['category-grid'].data;

      expect(categories[0]).toEqual({
        id: 0,
        name: '전체',
        slug: '',
        iconCode: '👕',
        isActive: true,
        link: '/categories',
        products: [],
      });
      expect(categories).toHaveLength(2);
    });

    it('비활성 카테고리와 상품이 없는 카테고리는 뺀다', async () => {
      mockDomain(
        [
          category({ id: 1, name: '의류' }),
          category({ id: 2, name: '비활성', isActive: false }),
          category({ id: 3, name: '빈 카테고리' }),
        ],
        [product({ categoryId: 1 }), product({ id: 11, categoryId: 2 })],
      );

      const { categories } = (await componentsById())['category-grid'].data;

      expect(categories.map((c: { name: string }) => c.name)).toEqual(['전체', '의류']);
    });

    it('상품을 카테고리별로 묶고 링크와 기본 아이콘을 채운다', async () => {
      const noIcon = category({ id: 2, name: '신발', slug: 'shoes' });
      delete noIcon.iconCode;
      mockDomain(
        [category({ id: 1 }), noIcon],
        [
          product({ id: 10, categoryId: 1 }),
          product({ id: 11, categoryId: 2 }),
          product({ id: 12, categoryId: 2 }),
        ],
      );

      const { categories } = (await componentsById())['category-grid'].data;
      const shoes = categories[2];

      expect(categories[1].products.map((p: { id: number }) => p.id)).toEqual([10]);
      expect(shoes.products.map((p: { id: number }) => p.id)).toEqual([11, 12]);
      expect(shoes.link).toBe('/categories?category=2');
      expect(shoes.iconCode).toBe('📦');
    });

    it('할인이 있는 상품에만 discount 와 originalPrice 를 넣는다', async () => {
      mockDomain(
        [category()],
        [product({ id: 10 }), product({ id: 11, discountPercentage: 20, originalPrice: 10000 })],
      );

      const [plain, discounted] = (await componentsById())['category-grid'].data.categories[1]
        .products;

      expect(plain).not.toHaveProperty('discount');
      expect(plain).not.toHaveProperty('originalPrice');
      expect(discounted).toMatchObject({ discount: 20, originalPrice: 10000 });
      expect(plain.rating).toBe(4.5);
    });
  });

  describe('필터', () => {
    it('기본 필터와 정렬 옵션을 돌려준다', async () => {
      mockDomain([category()], [product()]);

      const { filterOptions, sortOptions } = (await componentsById())['product-filters'].data;

      expect(filterOptions.map((f: { value: string }) => f.value)).toEqual([
        '전체',
        '할인상품',
        '신상품',
        '인기상품',
      ]);
      expect(sortOptions.map((s: { value: string }) => s.value)).toEqual([
        'popular',
        'price-low',
        'price-high',
        'rating',
        'newest',
      ]);
    });
  });

  describe('상품 그리드', () => {
    it('상태에 따라 태그를 붙인다', async () => {
      mockDomain(
        [category()],
        [
          product({ id: 10 }),
          product({ id: 11, isNew: true, isFeatured: true, discountPercentage: 10 }),
        ],
      );

      const [plain, tagged] = (await componentsById())['product-grid'].data.allProducts;

      expect(plain.tags).toEqual([]);
      expect(tagged.tags).toEqual([
        { name: 'NEW', color: TAGS_COLORS.NEW },
        { name: '추천', color: TAGS_COLORS.RECOMMENDED },
        { name: '할인', color: TAGS_COLORS.DISCOUNT },
      ]);
    });

    it('할인 상품의 원가를 할인율로 역산한다', async () => {
      mockDomain([category()], [product({ price: 8000, discountPercentage: 20 })]);

      const [discounted] = (await componentsById())['product-grid'].data.allProducts;

      expect(discounted.discount).toBe(20);
      expect(discounted.originalPrice).toBe(10000);
    });

    it('상품 목록이 없으면 빈 배열로 처리한다', async () => {
      mockDomain([category()], undefined);

      const components = await componentsById();

      expect(components['product-grid'].data.allProducts).toEqual([]);
      expect(components['category-grid'].data.categories).toHaveLength(1);
    });
  });

  it('상품 도메인 호출이 실패하면 오류를 그대로 전달한다', async () => {
    mockClient.getCategories.mockRejectedValue(new Error('상품 서버 응답 없음'));
    mockClient.getProducts.mockResolvedValue({ products: [], total: 0, page: 1, limit: 20 });

    await expect(categoryService.getCategoryPageData()).rejects.toThrow('상품 서버 응답 없음');
  });
});
