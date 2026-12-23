import { randomUUID } from 'node:crypto';
import {
  categoryInUse,
  duplicateCategory,
  duplicateSection,
  sectionNotFound,
  type Category,
  type CategorySection,
} from '../domain/category.js';
import type { CategoryRepository } from '../domain/category.repository.js';

type StoredCategory = Omit<Category, 'productCount'>;
type StoredSection = Omit<CategorySection, 'categoryCount'>;

/** For tests: same contract as the Drizzle repository. `usage` simulates the products that use it. */
export class InMemoryCategoryRepository implements CategoryRepository {
  readonly categories = new Map<string, StoredCategory>();
  readonly sections = new Map<string, StoredSection>();
  readonly usage = new Map<string, number>();

  private view(c: StoredCategory): Category {
    return { ...c, productCount: this.usage.get(c.id) ?? 0 };
  }

  private sectionView(s: StoredSection): CategorySection {
    const categoryCount = [...this.categories.values()].filter((c) => c.sectionId === s.id).length;
    return { ...s, categoryCount };
  }

  private assertUnique(name: string, exceptId?: string) {
    const taken = [...this.categories.values()].some(
      (c) => c.id !== exceptId && c.name.toLowerCase() === name.toLowerCase(),
    );
    if (taken) throw duplicateCategory();
  }

  private assertSection(sectionId: string | null) {
    if (sectionId && !this.sections.has(sectionId)) throw sectionNotFound();
  }

  private nextPosition(sectionId: string | null) {
    const positions = [...this.categories.values()].filter((c) => c.sectionId === sectionId).map((c) => c.position);
    return positions.length ? Math.max(...positions) + 1 : 0;
  }

  async list() {
    const rank = (c: StoredCategory) => (c.sectionId ? (this.sections.get(c.sectionId)?.position ?? 0) : Infinity);
    return [...this.categories.values()]
      .sort(
        (a, b) =>
          rank(a) - rank(b) ||
          (a.sectionId ? a.position - b.position : 0) ||
          a.name.toLowerCase().localeCompare(b.name.toLowerCase()),
      )
      .map((c) => this.view(c));
  }

  async findById(id: string) {
    const c = this.categories.get(id);
    return c ? this.view(c) : null;
  }

  async create(name: string, sectionId: string | null) {
    this.assertUnique(name);
    this.assertSection(sectionId);
    const now = new Date();
    const category: StoredCategory = {
      id: randomUUID(),
      name,
      isActive: true,
      sectionId,
      position: this.nextPosition(sectionId),
      createdAt: now,
      updatedAt: now,
    };
    this.categories.set(category.id, category);
    return this.view(category);
  }

  async update(id: string, { name, sectionId }: { name: string; sectionId: string | null }) {
    const current = this.categories.get(id);
    if (!current) return null;
    this.assertUnique(name, id);
    this.assertSection(sectionId);
    const position = current.sectionId === sectionId ? current.position : this.nextPosition(sectionId);
    const updated = { ...current, name, sectionId, position, updatedAt: new Date() };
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

  async reorder(sectionId: string | null, ids: string[]) {
    ids.forEach((id, position) => {
      const c = this.categories.get(id);
      if (c && c.sectionId === sectionId) this.categories.set(id, { ...c, position });
    });
  }

  async listSections() {
    return [...this.sections.values()]
      .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name))
      .map((s) => this.sectionView(s));
  }

  async findSectionById(id: string) {
    const s = this.sections.get(id);
    return s ? this.sectionView(s) : null;
  }

  private assertUniqueSection(name: string, exceptId?: string) {
    const taken = [...this.sections.values()].some(
      (s) => s.id !== exceptId && s.name.toLowerCase() === name.toLowerCase(),
    );
    if (taken) throw duplicateSection();
  }

  async createSection(name: string) {
    this.assertUniqueSection(name);
    const now = new Date();
    const positions = [...this.sections.values()].map((s) => s.position);
    const section: StoredSection = {
      id: randomUUID(),
      name,
      position: positions.length ? Math.max(...positions) + 1 : 0,
      createdAt: now,
      updatedAt: now,
    };
    this.sections.set(section.id, section);
    return this.sectionView(section);
  }

  async renameSection(id: string, name: string) {
    const current = this.sections.get(id);
    if (!current) return null;
    this.assertUniqueSection(name, id);
    const updated = { ...current, name, updatedAt: new Date() };
    this.sections.set(id, updated);
    return this.sectionView(updated);
  }

  async deleteSection(id: string) {
    if (!this.sections.delete(id)) return false;
    for (const c of this.categories.values()) {
      if (c.sectionId === id) this.categories.set(c.id, { ...c, sectionId: null });
    }
    return true;
  }

  async reorderSections(ids: string[]) {
    ids.forEach((id, position) => {
      const s = this.sections.get(id);
      if (s) this.sections.set(id, { ...s, position });
    });
  }
}
