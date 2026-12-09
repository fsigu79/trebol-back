import { Module } from '@nestjs/common';
import {
  BoxTypeUseCases,
  ColorUseCases,
  StemLengthUseCases,
} from './application/product-options.use-cases.js';
import {
  BOX_TYPE_REPOSITORY,
  COLOR_REPOSITORY,
  STEM_LENGTH_REPOSITORY,
} from './domain/product-option.repository.js';
import {
  DrizzleBoxTypeRepository,
  DrizzleColorRepository,
  DrizzleStemLengthRepository,
} from './infrastructure/drizzle-product-option.repositories.js';
import {
  BoxTypesController,
  ColorsController,
  StemLengthsController,
} from './infrastructure/product-options.controllers.js';

/**
 * Catálogos de opciones de producto: colores, largos de tallo y tipos de caja.
 * Se mantienen aquí y se asignan desde el editor de productos.
 */
@Module({
  controllers: [ColorsController, StemLengthsController, BoxTypesController],
  providers: [
    { provide: COLOR_REPOSITORY, useClass: DrizzleColorRepository },
    { provide: STEM_LENGTH_REPOSITORY, useClass: DrizzleStemLengthRepository },
    { provide: BOX_TYPE_REPOSITORY, useClass: DrizzleBoxTypeRepository },
    ColorUseCases,
    StemLengthUseCases,
    BoxTypeUseCases,
  ],
})
export class ProductOptionsModule {}
