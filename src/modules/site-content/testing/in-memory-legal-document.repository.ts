import type {
  LegalDocument,
  LegalDocumentContent,
  LegalDocumentKind,
} from '../domain/legal-document.js';
import type { LegalDocumentRepository } from '../domain/legal-document.repository.js';

/** For tests (unit and e2e): same contract as the Drizzle repository. */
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
