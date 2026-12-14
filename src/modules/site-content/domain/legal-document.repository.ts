import type {
  LegalDocument,
  LegalDocumentContent,
  LegalDocumentKind,
} from './legal-document.js';

/** Puerto de persistencia de los documentos legales. */
export interface LegalDocumentRepository {
  /** null si nunca se editó. */
  find(kind: LegalDocumentKind): Promise<LegalDocument | null>;
  save(
    kind: LegalDocumentKind,
    content: LegalDocumentContent,
  ): Promise<LegalDocument>;
}

export const LEGAL_DOCUMENT_REPOSITORY = Symbol('LEGAL_DOCUMENT_REPOSITORY');
