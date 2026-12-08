import { ValidationError } from '@ecommerce/common';
import { ProductValidator } from '../utils/ProductValidator';
import { CreateProductOptionRequest, CreateProductRequest } from '../types/productTypes';

const validProduct = (overrides: Partial<CreateProductRequest> = {}): CreateProductRequest => ({
  name: '테스트 상품',
  description: '상품 설명',
  price: 8000,
  originalPrice: 10000,
  categoryId: 1,
  sellerId: 'seller-1',
  ...overrides,
});

const validOption = (
  overrides: Partial<CreateProductOptionRequest> = {},
): CreateProductOptionRequest => ({
  optionType: 'color',
  optionName: '색상',
  optionValue: 'red',
  ...overrides,
});

const image = (overrides: Partial<{ name: string; type: string; size: number }> = {}): File =>
  ({ name: 'photo.png', type: 'image/png', size: 1024, ...overrides }) as unknown as File;

const reasonsOf = (validator: ProductValidator, product: CreateProductRequest): string[] =>
  validator.validate(product).errors.map((e) => `${e.details?.field}:${e.details?.reason}`);

describe('ProductValidator', () => {
  const validator = new ProductValidator();

  describe('validate - 기본 필드', () => {
    it('올바른 상품은 통과한다', () => {
      expect(validator.validate(validProduct())).toEqual({ isValid: true, errors: [] });
    });

    it.each([
      ['name', { name: '' }, 'name:required'],
      ['name 공백', { name: '   ' }, 'name:required'],
      ['description', { description: '' }, 'description:required'],
      ['sellerId', { sellerId: ' ' }, 'sellerId:required'],
      ['price 0', { price: 0 }, 'price:positive_number'],
      ['price 음수', { price: -1 }, 'price:positive_number'],
      ['originalPrice 0', { originalPrice: 0 }, 'originalPrice:positive_number'],
      ['categoryId 0', { categoryId: 0 }, 'categoryId:invalid'],
    ])('%s 가 잘못되면 오류를 낸다', (_label, overrides, expected) => {
      expect(reasonsOf(validator, validProduct(overrides))).toContain(expected);
    });

    it('상품명과 설명의 최대 길이를 검사한다', () => {
      expect(reasonsOf(validator, validProduct({ name: 'a'.repeat(200) }))).toEqual([]);
      expect(reasonsOf(validator, validProduct({ name: 'a'.repeat(201) }))).toEqual([
        'name:max_length',
      ]);
      expect(reasonsOf(validator, validProduct({ description: 'a'.repeat(2001) }))).toEqual([
        'description:max_length',
      ]);
    });

    it('여러 필드가 잘못되면 오류를 모두 모은다', () => {
      const result = validator.validate(validProduct({ name: '', sellerId: '', categoryId: -1 }));

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(3);
      expect(result.errors.every((e) => e instanceof ValidationError)).toBe(true);
    });
  });

  describe('validate - 비즈니스 규칙', () => {
    it('판매가가 원가보다 높으면 오류를 낸다', () => {
      expect(reasonsOf(validator, validProduct({ price: 12000, originalPrice: 10000 }))).toEqual([
        'price:price_exceeds_original',
      ]);
    });

    it('판매가와 원가가 같으면 통과한다', () => {
      expect(reasonsOf(validator, validProduct({ price: 10000, originalPrice: 10000 }))).toEqual(
        [],
      );
    });

    it.each([-1, 101])('할인율 %d 는 범위를 벗어난 값이다', (discountPercentage) => {
      expect(reasonsOf(validator, validProduct({ discountPercentage }))).toEqual([
        'discountPercentage:out_of_range',
      ]);
    });

    it.each([0, 100])('할인율 %d 는 허용한다', (discountPercentage) => {
      expect(reasonsOf(validator, validProduct({ discountPercentage }))).toEqual([]);
    });

    it('재고와 무게는 음수일 수 없다', () => {
      expect(reasonsOf(validator, validProduct({ stock: -1, weight: -0.5 }))).toEqual([
        'stock:negative_value',
        'weight:negative_value',
      ]);
      expect(reasonsOf(validator, validProduct({ stock: 0, weight: 0 }))).toEqual([]);
    });
  });

  describe('validate - 이미지', () => {
    it('이미지 배열이 비어 있으면 오류를 낸다', () => {
      expect(reasonsOf(validator, validProduct({ images: [] }))).toEqual(['images:required']);
    });

    it('이미지 필드 자체가 없으면 이미지 검사를 건너뛴다', () => {
      expect(reasonsOf(validator, validProduct())).toEqual([]);
    });

    it('최대 개수를 넘으면 오류를 낸다', () => {
      const images = Array.from({ length: 6 }, () => image());

      expect(reasonsOf(validator, validProduct({ images }))).toEqual(['images:max_count_exceeded']);
    });

    it('파일 크기, 형식, 파일명을 파일별로 검사한다', () => {
      const images = [
        image(),
        image({ size: 10 * 1024 * 1024 + 1 }),
        image({ type: 'application/pdf' }),
        image({ name: ' ' }),
      ];

      expect(reasonsOf(validator, validProduct({ images }))).toEqual([
        'images[1]:file_size_exceeded',
        'images[2]:invalid_file_type',
        'images[3]:invalid_filename',
      ]);
    });

    it('설정으로 제한을 바꿀 수 있다', () => {
      const strict = new ProductValidator({
        images: { maxCount: 1, maxFileSize: 100, allowedTypes: ['image/png'], required: false },
      });

      expect(reasonsOf(strict, validProduct({ images: [] }))).toEqual([]);
      expect(reasonsOf(strict, validProduct({ images: [image(), image()] }))).toContain(
        'images:max_count_exceeded',
      );
    });
  });

  describe('validate - 옵션', () => {
    it('올바른 옵션은 통과한다', () => {
      const options = [validOption(), validOption({ optionValue: 'blue' })];

      expect(reasonsOf(validator, validProduct({ options }))).toEqual([]);
    });

    it('옵션의 필수 값이 없으면 위치와 함께 오류를 낸다', () => {
      const options = [validOption(), validOption({ optionType: '', optionName: ' ' })];

      expect(reasonsOf(validator, validProduct({ options }))).toEqual([
        'options[1].optionType:required',
        'options[1].optionName:required',
      ]);
    });

    it('옵션의 길이와 음수 값을 검사한다', () => {
      const options = [
        validOption({
          optionName: 'a'.repeat(101),
          optionValue: 'b'.repeat(101),
          sku: 'c'.repeat(101),
          additionalPrice: -1,
          stock: -1,
        }),
      ];

      expect(reasonsOf(validator, validProduct({ options })).sort()).toEqual(
        [
          'options[0].optionName:max_length',
          'options[0].optionValue:max_length',
          'options[0].sku:max_length',
          'options[0].additionalPrice:negative_value',
          'options[0].stock:negative_value',
        ].sort(),
      );
    });

    it('유형과 값이 같은 옵션은 중복으로 본다', () => {
      const options = [
        validOption(),
        validOption({ optionName: '다른 이름' }),
        validOption({ optionType: 'size' }),
      ];

      expect(reasonsOf(validator, validProduct({ options }))).toEqual([
        'options[1]:duplicate_option',
      ]);
    });

    it('옵션이 최대 개수를 넘으면 오류를 낸다', () => {
      const options = Array.from({ length: 51 }, (_, i) => validOption({ optionValue: `v${i}` }));

      expect(reasonsOf(validator, validProduct({ options }))).toContain(
        'options:max_count_exceeded',
      );
    });
  });

  describe('validateAndThrow', () => {
    it('올바른 상품이면 아무것도 던지지 않는다', () => {
      expect(() => validator.validateAndThrow(validProduct())).not.toThrow();
    });

    it('오류 메시지를 이어 붙인 ValidationError 를 던진다', () => {
      let thrown: unknown;
      try {
        validator.validateAndThrow(validProduct({ name: '', price: 0 }));
      } catch (error) {
        thrown = error;
      }
      const validationError = thrown as ValidationError;

      expect(validationError).toBeInstanceOf(ValidationError);
      expect(validationError.statusCode).toBe(400);
      expect(validationError.message).toBe(
        '상품 검증 실패: 상품명은 필수입니다. | 가격은 0보다 커야 합니다.',
      );
      expect(validationError.details?.context.errors).toHaveLength(2);
    });
  });

  describe('ID 검증', () => {
    it.each([0, -1, NaN])('%p 는 유효하지 않은 ID 다', (id) => {
      expect(() => validator.validateProductId(id)).toThrow('유효하지 않은 상품 ID입니다.');
      expect(() => validator.validateImageId(id)).toThrow('유효하지 않은 이미지 ID입니다.');
      expect(() => validator.validateOptionId(id)).toThrow('유효하지 않은 옵션 ID입니다.');
    });

    it('양수 ID 는 통과한다', () => {
      expect(() => validator.validateProductId(1)).not.toThrow();
      expect(() => validator.validateImageId(1)).not.toThrow();
      expect(() => validator.validateOptionId(1)).not.toThrow();
    });
  });
});
