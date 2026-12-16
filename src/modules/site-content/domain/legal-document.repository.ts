import type {
  LegalDocument,
  LegalDocumentContent,
  LegalDocumentKind,
} from './legal-document.js';

/** Persistence port for the legal documents. */
export interface LegalDocumentRepository {
  /** null if it was never edited. */
  find(kind: LegalDocumentKind): Promise<LegalDocument | null>;
  save(
    kind: LegalDocumentKind,
    content: LegalDocumentContent,
  ): Promise<LegalDocument>;
}

export const LEGAL_DOCUMENT_REPOSITORY = Symbol('LEGAL_DOCUMENT_REPOSITORY');
