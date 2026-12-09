import { randomUUID } from 'node:crypto';
import { categoryInUse, duplicateCategory, type Category } from '../domain/category.js';
import type { CategoryRepository } from '../domain/category.repository.js';

/** Para pruebas: mismo contrato que el repositorio Drizzle. `usage` simula los productos que la usan. */
export class InMemoryCategoryRepository implements CategoryRepository {
  readonly categories = new Map<string, Omit<Category, 'productCount'>>();
  readonly usage = new Map<string, number>();

  private view(c: Omit<Category, 'productCount'>): Category {
    return { ...c, productCount: this.usage.get(c.id) ?? 0 };
  }

  private assertUnique(name: string, exceptId?: string) {
    const taken = [...this.categories.values()].some(
      (c) => c.id !== exceptId && c.name.toLowerCase() === name.toLowerCase(),
    );
    if (taken) throw duplicateCategory();
  }

  async list() {
    return [...this.categories.values()]
      .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
      .map((c) => this.view(c));
  }

  async findById(id: string) {
    const c = this.categories.get(id);
    return c ? this.view(c) : null;
  }

  async create(name: string) {
    this.assertUnique(name);
    const now = new Date();
    const category = { id: randomUUID(), name, isActive: true, createdAt: now, updatedAt: now };
    this.categories.set(category.id, category);
    return this.view(category);
  }

  async rename(id: string, name: string) {
    const current = this.categories.get(id);
    if (!current) return null;
    this.assertUnique(name, id);
    const updated = { ...current, name, updatedAt: new Date() };
    this.categories.set(id, updated);
    return this.view(updated);
  }

  async setActive(id: string, isActive: boolean) {
    const current = this.categories.get(id);
    if (!current) return null;
    const updated = { ...current, isActive, updatedAt: new Date() };
    this.categories.set(id, updated);
    return this.view(updated);
  }

  async delete(id: string) {
    if ((this.usage.get(id) ?? 0) > 0) throw categoryInUse();
    return this.categories.delete(id);
  }
}
