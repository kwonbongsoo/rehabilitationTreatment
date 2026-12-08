import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MulterModule } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { getDatabaseConfig } from '@config/database.config';
import { Product, Category, ProductOption, ProductImage } from '@entities/index';
import { ProductController } from '@controllers/product.controller';
import { CategoryController } from '@controllers/category.controller';
import { MetricsController } from '@controllers/metrics.controller';
import { ProductService } from '@services/product.service';
import { CategoryService } from '@services/category.service';
import { S3UploadService } from '@services/s3-upload.service';
import { DataInitializerService } from '@services/data-initializer.service';

// NestJS 전용 메트릭 시스템 활성화
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Docker 런타임에만 있는 메트릭 모듈이라 경로로 불러온다
const { MetricsMiddleware, ProductMetricsService } = require('/app/monitoring/nestjs-metrics.js');

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: getDatabaseConfig,
      inject: [ConfigService],
    }),
    TypeOrmModule.forFeature([Product, Category, ProductOption, ProductImage]),
    MulterModule.register({
      storage: memoryStorage(),
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB
      },
      fileFilter: (req, file, cb) => {
        // 허용된 이미지 타입 검증
        const allowedTypes = [
          'image/jpeg',
          'image/jpg',
          'image/png',
          'image/webp',
          'image/avif',
          'image/gif',
        ];
        if (allowedTypes.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(new Error(`지원하지 않는 이미지 형식입니다. (형식: ${file.mimetype})`), false);
        }
      },
    }),
  ],
  controllers: [ProductController, CategoryController, MetricsController],
  providers: [
    ProductService,
    CategoryService,
    S3UploadService,
    DataInitializerService,
    ProductMetricsService, // NestJS 메트릭 서비스 활성화
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // NestJS 메트릭 미들웨어 활성화
    consumer.apply(MetricsMiddleware).forRoutes('{*splat}'); // 모든 라우트에 적용 (Nest 11 / Express 5 와일드카드 문법)

    console.info('✅ Product Domain Server: NestJS 메트릭 시스템 활성화');

    // Event Loop Lag 정기 측정 시작
    const productMetricsService = new ProductMetricsService();
    productMetricsService.startEventLoopLagMeasurement('product-server', 5000);
    console.info('🔄 Event Loop Lag 측정 시작 (5초 간격)');
  }
}
