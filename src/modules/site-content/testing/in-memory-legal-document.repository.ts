import type {
  LegalDocument,
  LegalDocumentContent,
  LegalDocumentKind,
} from '../domain/legal-document.js';
import type { LegalDocumentRepository } from '../domain/legal-document.repository.js';

/** Para pruebas (unitarias y e2e): mismo contrato que el repositorio Drizzle. */
export class InMemoryLegalDocumentRepository implements LegalDocumentRepository {
  readonly stored = new Map<LegalDocumentKind, LegalDocument>();

  async find(kind: LegalDocumentKind) {
    return this.stored.get(kind) ?? null;
  }

  async save(kind: LegalDocumentKind, content: LegalDocumentContent) {
    const document = { ...content, updatedAt: new Date() };
    this.stored.set(kind, document);
    return document;
  }
}
