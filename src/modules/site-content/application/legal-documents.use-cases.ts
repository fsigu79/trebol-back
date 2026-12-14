import { Inject, Injectable } from '@nestjs/common';
import {
  normalizeLegalContent,
  type LegalDocument,
  type LegalDocumentContent,
  type LegalDocumentKind,
} from '../domain/legal-document.js';
import { DEFAULT_LEGAL_CONTENT } from '../domain/legal-document.defaults.js';
import {
  LEGAL_DOCUMENT_REPOSITORY,
  type LegalDocumentRepository,
} from '../domain/legal-document.repository.js';

/** Lo que reciben trebol-web y el admin. */
export type LegalDocumentView = LegalDocument;

function toView(document: LegalDocument): LegalDocumentView {
  return {
    title: document.title,
    subtitle: document.subtitle,
    lastUpdated: document.lastUpdated,
    sections: document.sections.map((s) => ({ title: s.title, body: s.body })),
    updatedAt: document.updatedAt,
  };
}

/** Público (trebol-web) y admin: el documento publicado (o el por defecto). */
@Injectable()
export class GetLegalDocumentUseCase {
  constructor(
    @Inject(LEGAL_DOCUMENT_REPOSITORY)
    private readonly documents: LegalDocumentRepository,
  ) {}

  async execute(kind: LegalDocumentKind): Promise<LegalDocumentView> {
    const saved = await this.documents.find(kind);
    return toView(saved ?? { ...DEFAULT_LEGAL_CONTENT[kind], updatedAt: null });
  }
}

@Injectable()
export class UpdateLegalDocumentUseCase {
  constructor(
    @Inject(LEGAL_DOCUMENT_REPOSITORY)
    private readonly documents: LegalDocumentRepository,
  ) {}

  async execute(
    kind: LegalDocumentKind,
    input: LegalDocumentContent,
  ): Promise<LegalDocumentView> {
    return toView(
      await this.documents.save(kind, normalizeLegalContent(input)),
    );
  }
}
