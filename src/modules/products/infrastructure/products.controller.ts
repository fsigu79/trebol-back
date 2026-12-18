import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { FileInterceptor } from '@nestjs/platform-express';
import { uploadToDisk, type StoredUpload } from '@nestjs/storage';
import {
  ApiCookieAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  IMAGE_CONTENT_TYPES,
  MEDIA_DISK,
} from '../../../shared/infrastructure/storage/media-storage.module.js';
import { RequirePermission } from '../../auth/infrastructure/require-permission.decorator.js';
import { PERMISSIONS } from '../../permissions/domain/permission-catalog.js';
import {
  AddProductImageUseCase,
  CheckProductSlugUseCase,
  CreateProductUseCase,
  DeleteProductUseCase,
  GetCatalogProductUseCase,
  GetProductUseCase,
  ListProductsUseCase,
  ListPublishedProductsUseCase,
  ListCatalogProductsUseCase,
  RemoveProductImageUseCase,
  ReorderProductImagesUseCase,
  ReorderProductsUseCase,
  UpdateProductUseCase,
} from '../application/products.use-cases.js';
import {
  MAX_PRODUCT_IMAGE_BYTES,
  catalogSlugSchema,
  imageIdSchema,
  productIdSchema,
  productSchema,
  reorderProductImagesSchema,
  reorderProductsSchema,
  slugAvailabilityQuerySchema,
  type ProductBody,
  type ReorderProductImagesBody,
  type ReorderProductsBody,
  type SlugAvailabilityQuery,
} from './products.schemas.js';

/**
 * Catalog products: GET /products/published, /products/catalog and /products/catalog/:slug
 * are public (trebol-web); the rest are for the admin.
 */
@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly published: ListPublishedProductsUseCase,
    private readonly catalog: ListCatalogProductsUseCase,
    private readonly catalogProduct: GetCatalogProductUseCase,
    private readonly slugAvailability: CheckProductSlugUseCase,
    private readonly listAll: ListProductsUseCase,
    private readonly getOne: GetProductUseCase,
    private readonly createProduct: CreateProductUseCase,
    private readonly updateProduct: UpdateProductUseCase,
    private readonly deleteProduct: DeleteProductUseCase,
    private readonly reorderProducts: ReorderProductsUseCase,
    private readonly addImage: AddProductImageUseCase,
    private readonly removeImage: RemoveProductImageUseCase,
    private readonly reorderImages: ReorderProductImagesUseCase,
  ) {}

  // Goes before ':id' so "published" isn't taken as an id.
  @ApiOperation({ summary: 'Site Best Sellers: active and marked as best seller, with a photo, in order (public)' })
  @Public()
  @Get('published')
  async listPublished() {
    return { products: await this.published.execute() };
  }

  @ApiOperation({ summary: 'Site catalog: active products with a photo, with their active category, colors and stem lengths (public)' })
  @Public()
  @Get('catalog')
  async listCatalog() {
    return { products: await this.catalog.execute() };
  }

  @ApiOperation({
    summary:
      'A product page on the site by its slug: texts, specifications, gallery and active options (public; 404 if inactive or without a photo)',
  })
  @Public()
  @Get('catalog/:slug')
  oneInCatalog(@Param('slug', { schema: catalogSlugSchema }) slug: string) {
    return this.catalogProduct.execute(slug);
  }

  // Goes before ':id' so "slug-availability" isn't taken as an id.
  @ApiOperation({
    summary:
      'Checks a slug while typing: normalizes it and says whether it is valid and available (excludeId = the product being edited)',
  })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCTS_READ)
  @Get('slug-availability')
  checkSlug(@Query({ schema: slugAvailabilityQuerySchema }) query: SlugAvailabilityQuery) {
    return this.slugAvailability.execute(query.slug, query.excludeId);
  }

  @ApiOperation({ summary: 'All products, active and inactive, in order' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCTS_READ)
  @Get()
  list() {
    return this.listAll.execute();
  }

  @ApiOperation({ summary: 'Changes the order: ids of every product, from first to last' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCTS_UPDATE)
  @Put('order')
  reorder(@Body({ schema: reorderProductsSchema }) body: ReorderProductsBody) {
    return this.reorderProducts.execute(body.ids);
  }

  @ApiOperation({ summary: 'A product with its photos' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCTS_READ)
  @Get(':id')
  one(@Param('id', { schema: productIdSchema }) id: string) {
    return this.getOne.execute(id);
  }

  @ApiOperation({
    summary:
      'Creates a product at the end, without photos (hence inactive). Without a slug, one is generated from the name; a taken slug returns 409',
  })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCTS_CREATE)
  @Post()
  create(@Body({ schema: productSchema }) body: ProductBody) {
    return this.createProduct.execute(body);
  }

  @ApiOperation({
    summary:
      'Edits the product (active requires at least one photo). Missing slug, texts, specifications and lists are kept; a taken slug returns 409',
  })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCTS_UPDATE)
  @Put(':id')
  update(
    @Param('id', { schema: productIdSchema }) id: string,
    @Body({ schema: productSchema }) body: ProductBody,
  ) {
    return this.updateProduct.execute(id, body);
  }

  @ApiOperation({ summary: 'Deletes the product and its photos' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCTS_DELETE)
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', { schema: productIdSchema }) id: string) {
    await this.deleteProduct.execute(id);
  }

  @ApiOperation({ summary: 'Adds a photo at the end of the gallery (JPEG, PNG, WebP or AVIF, max 20 MB)' })
  @ApiCookieAuth()
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['image'],
      properties: { image: { type: 'string', format: 'binary' } },
    },
  })
  @RequirePermission(PERMISSIONS.PRODUCTS_UPDATE)
  @Post(':id/images')
  @HttpCode(200)
  // Guards run before the interceptor: without permission no file is written.
  @UseInterceptors(
    FileInterceptor('image', {
      storage: uploadToDisk({
        disk: MEDIA_DISK,
        contentTypes: IMAGE_CONTENT_TYPES, // type detected from the bytes; anything else => 415
        key: (file) => `products/${randomUUID()}${file.extension}`,
      }),
      limits: { fileSize: MAX_PRODUCT_IMAGE_BYTES, files: 1 }, // larger => 413
    }),
  )
  upload(
    @Param('id', { schema: productIdSchema }) id: string,
    @UploadedFile() file: StoredUpload | undefined,
  ) {
    if (!file) throw new BadRequestException('Missing file in the "image" field');
    return this.addImage.execute(id, file.key);
  }

  @ApiOperation({ summary: 'Changes the photo order; the first one becomes the main photo' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCTS_UPDATE)
  @Put(':id/images/order')
  reorderGallery(
    @Param('id', { schema: productIdSchema }) id: string,
    @Body({ schema: reorderProductImagesSchema }) body: ReorderProductImagesBody,
  ) {
    return this.reorderImages.execute(id, body.ids);
  }

  @ApiOperation({ summary: 'Removes a photo (not the only one of an active product)' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCTS_UPDATE)
  @Delete(':id/images/:imageId')
  deleteImage(
    @Param('id', { schema: productIdSchema }) id: string,
    @Param('imageId', { schema: imageIdSchema }) imageId: string,
  ) {
    return this.removeImage.execute(id, imageId);
  }
}
