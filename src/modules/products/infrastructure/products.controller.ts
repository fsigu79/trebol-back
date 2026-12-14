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
 * Productos del catálogo: GET /products/published, /products/catalog y /products/catalog/:slug
 * son públicos (trebol-web); el resto, para el admin.
 */
@ApiTags('Productos')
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

  // Va antes de ':id' para que "published" no se tome como un id.
  @ApiOperation({ summary: 'Best Sellers del sitio: activos y marcados como best seller, con foto, en orden (público)' })
  @Public()
  @Get('published')
  async listPublished() {
    return { products: await this.published.execute() };
  }

  @ApiOperation({ summary: 'Catálogo del sitio: productos activos con foto, con su categoría, colores y largos activos (público)' })
  @Public()
  @Get('catalog')
  async listCatalog() {
    return { products: await this.catalog.execute() };
  }

  @ApiOperation({
    summary:
      'Página de un producto del sitio por su slug: textos, ficha, galería y opciones activas (público; 404 si no está activo o no tiene foto)',
  })
  @Public()
  @Get('catalog/:slug')
  oneInCatalog(@Param('slug', { schema: catalogSlugSchema }) slug: string) {
    return this.catalogProduct.execute(slug);
  }

  // Va antes de ':id' para que "slug-availability" no se tome como un id.
  @ApiOperation({
    summary:
      'Verifica un slug mientras se escribe: lo normaliza y dice si es válido y si está libre (excludeId = el producto que se edita)',
  })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCTS_READ)
  @Get('slug-availability')
  checkSlug(@Query({ schema: slugAvailabilityQuerySchema }) query: SlugAvailabilityQuery) {
    return this.slugAvailability.execute(query.slug, query.excludeId);
  }

  @ApiOperation({ summary: 'Todos los productos, activos e inactivos, en orden' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCTS_READ)
  @Get()
  list() {
    return this.listAll.execute();
  }

  @ApiOperation({ summary: 'Cambia el orden: ids de todos los productos, del primero al último' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCTS_UPDATE)
  @Put('order')
  reorder(@Body({ schema: reorderProductsSchema }) body: ReorderProductsBody) {
    return this.reorderProducts.execute(body.ids);
  }

  @ApiOperation({ summary: 'Un producto con sus fotos' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCTS_READ)
  @Get(':id')
  one(@Param('id', { schema: productIdSchema }) id: string) {
    return this.getOne.execute(id);
  }

  @ApiOperation({
    summary:
      'Crea un producto al final, sin fotos (por eso inactivo). Sin slug, se genera del nombre; un slug ocupado da 409',
  })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCTS_CREATE)
  @Post()
  create(@Body({ schema: productSchema }) body: ProductBody) {
    return this.createProduct.execute(body);
  }

  @ApiOperation({
    summary:
      'Edita el producto (activo exige al menos una foto). Slug, textos, ficha y listas ausentes se conservan; un slug ocupado da 409',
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

  @ApiOperation({ summary: 'Borra el producto y sus fotos' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCTS_DELETE)
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', { schema: productIdSchema }) id: string) {
    await this.deleteProduct.execute(id);
  }

  @ApiOperation({ summary: 'Agrega una foto al final de la galería (JPEG, PNG, WebP o AVIF, máx. 5 MB)' })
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
  // Los guards corren antes que el interceptor: sin permiso no se escribe ningún archivo.
  @UseInterceptors(
    FileInterceptor('image', {
      storage: uploadToDisk({
        disk: MEDIA_DISK,
        contentTypes: IMAGE_CONTENT_TYPES, // tipo detectado por los bytes; otro => 415
        key: (file) => `products/${randomUUID()}${file.extension}`,
      }),
      limits: { fileSize: MAX_PRODUCT_IMAGE_BYTES, files: 1 }, // más grande => 413
    }),
  )
  upload(
    @Param('id', { schema: productIdSchema }) id: string,
    @UploadedFile() file: StoredUpload | undefined,
  ) {
    if (!file) throw new BadRequestException('Falta el archivo en el campo "image"');
    return this.addImage.execute(id, file.key);
  }

  @ApiOperation({ summary: 'Cambia el orden de las fotos; la primera queda como principal' })
  @ApiCookieAuth()
  @RequirePermission(PERMISSIONS.PRODUCTS_UPDATE)
  @Put(':id/images/order')
  reorderGallery(
    @Param('id', { schema: productIdSchema }) id: string,
    @Body({ schema: reorderProductImagesSchema }) body: ReorderProductImagesBody,
  ) {
    return this.reorderImages.execute(id, body.ids);
  }

  @ApiOperation({ summary: 'Quita una foto (no la única de un producto activo)' })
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
