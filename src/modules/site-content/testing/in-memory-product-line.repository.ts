import { randomUUID } from 'node:crypto';
import type {
  ProductLine,
  ProductLineContent,
  ProductLinesHeader,
} from '../domain/product-line.js';
import type {
  ProductLineChanges,
  ProductLineRepository,
  ProductLinesHeaderRepository,
} from '../domain/product-line.repository.js';

/** Para pruebas (unitarias y e2e): mismo contrato que los repositorios Drizzle. */
export class InMemoryProductLineRepository implements ProductLineRepository {
  readonly lines = new Map<string, ProductLine>();

  async list() {
    return [...this.lines.values()].sort((a, b) => a.position - b.position);
  }

  async findById(id: string) {
    return this.lines.get(id) ?? null;
  }

  async count() {
    return this.lines.size;
  }

  async create(content: ProductLineContent) {
    const positions = [...this.lines.values()].map((l) => l.position);
    const now = new Date();
    const line: ProductLine = {
      ...content,
      id: randomUUID(),
      position: positions.length ? Math.max(...positions) + 1 : 0,
      imageKey: null,
      createdAt: now,
      updatedAt: now,
    };
    this.lines.set(line.id, line);
    return line;
  }

  async update(id: string, changes: ProductLineChanges) {
    const current = this.lines.get(id);
    if (!current) return null;
    const updated = { ...current, ...changes, updatedAt: new Date() };
    this.lines.set(id, updated);
    return updated;
  }

  async delete(id: string) {
    const current = this.lines.get(id) ?? null;
    this.lines.delete(id);
    return current;
  }

  async reorder(orderedIds: string[]) {
    orderedIds.forEach((id, position) => {
      const line = this.lines.get(id);
      if (line) this.lines.set(id, { ...line, position });
    });
    return this.list();
  }
}

export class InMemoryProductLinesHeaderRepository implements ProductLinesHeaderRepository {
  stored: ProductLinesHeader | null = null;

  async find() {
    return this.stored;
  }

  async save(header: ProductLinesHeader) {
    this.stored = { ...header };
    return this.stored;
  }
}
