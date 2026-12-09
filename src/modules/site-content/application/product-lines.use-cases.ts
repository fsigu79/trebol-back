import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../shared/domain/domain.error.js';
import {
  MEDIA_STORAGE,
  type MediaStorage,
} from '../../../shared/application/ports/media-storage.port.js';
import {
  DEFAULT_PRODUCT_LINES_HEADER,
  assertCanAddProductLine,
  normalizeProductLineContent,
  normalizeProductLinesHeader,
  type ProductLine,
  type ProductLineContent,
  type ProductLinesHeader,
} from '../domain/product-line.js';
import {
  PRODUCT_LINES_HEADER_REPOSITORY,
  PRODUCT_LINE_REPOSITORY,
  type ProductLineRepository,
  type ProductLinesHeaderRepository,
} from '../domain/product-line.repository.js';
import { assertIsPermutation } from '../domain/safe-href.js';

/** Lo que reciben trebol-web y el admin: la tarjeta con la URL pública de su imagen. */
export interface ProductLineView extends ProductLineContent {
  id: string;
  position: number;
  /** null = sin imagen propia. */
  imageUrl: string | null;
  updatedAt: Date;
}

/** Lo público: la sección completa, solo con las tarjetas activas. */
export interface ProductLinesSectionView extends ProductLinesHeader {
  lines: ProductLineView[];
}

const notFound = () => new NotFoundError('La línea no existe o ya fue borrada');

abstract class ProductLineUseCase {
  constructor(
    @Inject(PRODUCT_LINE_REPOSITORY) protected readonly lines: ProductLineRepository,
    @Inject(MEDIA_STORAGE) protected readonly media: MediaStorage,
  ) {}

  protected toView(line: ProductLine): ProductLineView {
    return {
      id: line.id,
      position: line.position,
      isActive: line.isActive,
      name: line.name,
      href: line.href,
      linkLabel: line.linkLabel,
      imageUrl: line.imageKey ? this.media.url(line.imageKey) : null,
      updatedAt: line.updatedAt,
    };
  }

  protected async require(id: string): Promise<ProductLine> {
    const line = await this.lines.findById(id);
    if (!line) throw notFound();
    return line;
  }

  protected async deleteQuietly(key: string | null): Promise<void> {
    if (!key) return;
    await this.media.delete(key).catch(() => undefined);
  }
}

/** Público (trebol-web): título, descripción y las tarjetas activas en orden. */
@Injectable()
export class GetPublishedProductLinesUseCase extends ProductLineUseCase {
  constructor(
    @Inject(PRODUCT_LINE_REPOSITORY) lines: ProductLineRepository,
    @Inject(MEDIA_STORAGE) media: MediaStorage,
    @Inject(PRODUCT_LINES_HEADER_REPOSITORY)
    private readonly headers: ProductLinesHeaderRepository,
  ) {
    super(lines, media);
  }

  async execute(): Promise<ProductLinesSectionView> {
    const [header, lines] = await Promise.all([this.headers.find(), this.lines.list()]);
    return {
      ...(header ?? DEFAULT_PRODUCT_LINES_HEADER),
      lines: lines.filter((l) => l.isActive).map((l) => this.toView(l)),
    };
  }
}

@Injectable()
export class GetProductLinesHeaderUseCase {
  constructor(
    @Inject(PRODUCT_LINES_HEADER_REPOSITORY)
    private readonly headers: ProductLinesHeaderRepository,
  ) {}

  async execute(): Promise<ProductLinesHeader> {
    return (await this.headers.find()) ?? DEFAULT_PRODUCT_LINES_HEADER;
  }
}

@Injectable()
export class UpdateProductLinesHeaderUseCase {
  constructor(
    @Inject(PRODUCT_LINES_HEADER_REPOSITORY)
    private readonly headers: ProductLinesHeaderRepository,
  ) {}

  async execute(input: ProductLinesHeader): Promise<ProductLinesHeader> {
    return this.headers.save(normalizeProductLinesHeader(input));
  }
}

@Injectable()
export class ListProductLinesUseCase extends ProductLineUseCase {
  async execute(): Promise<ProductLineView[]> {
    return (await this.lines.list()).map((l) => this.toView(l));
  }
}

@Injectable()
export class GetProductLineUseCase extends ProductLineUseCase {
  async execute(id: string): Promise<ProductLineView> {
    return this.toView(await this.require(id));
  }
}

@Injectable()
export class CreateProductLineUseCase extends ProductLineUseCase {
  async execute(input: ProductLineContent): Promise<ProductLineView> {
    const content = normalizeProductLineContent(input);
    assertCanAddProductLine(await this.lines.count());
    return this.toView(await this.lines.create(content));
  }
}

@Injectable()
export class UpdateProductLineUseCase extends ProductLineUseCase {
  async execute(id: string, input: ProductLineContent): Promise<ProductLineView> {
    const saved = await this.lines.update(id, normalizeProductLineContent(input));
    if (!saved) throw notFound();
    return this.toView(saved);
  }
}

@Injectable()
export class DeleteProductLineUseCase extends ProductLineUseCase {
  async execute(id: string): Promise<void> {
    const deleted = await this.lines.delete(id);
    if (!deleted) throw notFound();
    await this.deleteQuietly(deleted.imageKey);
  }
}

@Injectable()
export class SetProductLineImageUseCase extends ProductLineUseCase {
  /** `imageKey`: el archivo que el adaptador HTTP acaba de guardar. */
  async execute(id: string, imageKey: string): Promise<ProductLineView> {
    let saved: ProductLine | null;
    let previousKey: string | null;
    try {
      previousKey = (await this.require(id)).imageKey;
      saved = await this.lines.update(id, { imageKey });
      if (!saved) throw notFound();
    } catch (error) {
      await this.deleteQuietly(imageKey); // no dejar el archivo nuevo huérfano
      throw error;
    }
    if (previousKey !== imageKey) await this.deleteQuietly(previousKey);
    return this.toView(saved);
  }
}

@Injectable()
export class RemoveProductLineImageUseCase extends ProductLineUseCase {
  async execute(id: string): Promise<ProductLineView> {
    const { imageKey } = await this.require(id);
    const saved = await this.lines.update(id, { imageKey: null });
    if (!saved) throw notFound();
    await this.deleteQuietly(imageKey);
    return this.toView(saved);
  }
}

@Injectable()
export class ReorderProductLinesUseCase extends ProductLineUseCase {
  async execute(orderedIds: string[]): Promise<ProductLineView[]> {
    const existing = await this.lines.list();
    assertIsPermutation(existing.map((l) => l.id), orderedIds);
    return (await this.lines.reorder(orderedIds)).map((l) => this.toView(l));
  }
}
