import { describe, expect, it } from 'vitest';
import { BusinessRuleError } from '../../../shared/domain/domain.error.js';
import {
  parseStoredLegalDate,
  type LegalDocumentContent,
} from '../domain/legal-document.js';
import { InMemoryLegalDocumentRepository } from '../testing/in-memory-legal-document.repository.js';
import {
  GetLegalDocumentUseCase,
  UpdateLegalDocumentUseCase,
} from './legal-documents.use-cases.js';

const content = (body: string): LegalDocumentContent => ({
  title: ' Privacy Policy ',
  subtitle: ' How we protect it. ',
  lastUpdated: ' 2026-12-14 ',
  sections: [{ title: ' Who We Are ', body }],
});

function setup() {
  const repo = new InMemoryLegalDocumentRepository();
  return {
    get: new GetLegalDocumentUseCase(repo),
    update: new UpdateLegalDocumentUseCase(repo),
  };
}

describe('Documentos legales', () => {
  it('sin editar devuelve los textos del diseño', async () => {
    const { get } = setup();
    const privacy = await get.execute('privacy-policy');
    const terms = await get.execute('terms-of-use');
    expect(privacy).toMatchObject({ title: 'Privacy Policy', lastUpdated: null, updatedAt: null });
    expect(privacy.sections).toHaveLength(15);
    expect(terms.sections).toHaveLength(13);
    expect(terms.sections[4].body).toContain(
      '[Privacy Policy](/privacy-policy)',
    );
  });

  it('guarda recortado, limpia las líneas en blanco de más y no toca el otro documento', async () => {
    const { get, update } = setup();
    await update.execute(
      'privacy-policy',
      content('  Uno.  \r\n\r\n\r\n\r\n- a\n- b  '),
    );
    const saved = await get.execute('privacy-policy');
    expect(saved).toMatchObject({
      title: 'Privacy Policy',
      subtitle: 'How we protect it.',
      lastUpdated: '2026-12-14',
      sections: [{ title: 'Who We Are', body: 'Uno.\n\n- a\n- b' }],
    });
    expect(saved.updatedAt).toBeInstanceOf(Date);
    expect((await get.execute('terms-of-use')).updatedAt).toBeNull();
  });

  it('acepta enlaces del sitio, mailto y https; rechaza javascript:', async () => {
    const { update } = setup();
    await expect(
      update.execute(
        'terms-of-use',
        content(
          'See [Contact](/contact), [mail](mailto:a@b.co) or [site](https://x.com). [date] stays.',
        ),
      ),
    ).resolves.toBeTruthy();
    await expect(
      update.execute('terms-of-use', content('[click](javascript:alert(1))')),
    ).rejects.toThrow(BusinessRuleError);
  });

  it('exige título, fecha y secciones completas', async () => {
    const { update } = setup();
    await expect(
      update.execute('privacy-policy', { ...content('x'), lastUpdated: ' ' }),
    ).rejects.toThrow('fecha');
    for (const lastUpdated of ['December 14, 2026', '2026-02-30', '1999-12-31', '2999-01-01']) {
      await expect(
        update.execute('privacy-policy', { ...content('x'), lastUpdated }),
      ).rejects.toThrow('fecha');
    }
    await expect(
      update.execute('privacy-policy', content('   ')),
    ).rejects.toThrow('sección 1');
    await expect(
      update.execute('privacy-policy', { ...content('x'), sections: [] }),
    ).rejects.toThrow(BusinessRuleError);
  });

  it('lee como fecha lo guardado antes como texto; un marcador queda sin fecha', () => {
    expect(parseStoredLegalDate('December 14, 2026')).toBe('2026-12-14');
    expect(parseStoredLegalDate(' march 3, 2025 ')).toBe('2025-03-03');
    expect(parseStoredLegalDate('2026-12-14')).toBe('2026-12-14');
    expect(parseStoredLegalDate('[date]')).toBeNull();
    expect(parseStoredLegalDate('February 30, 2026')).toBeNull();
    expect(parseStoredLegalDate(undefined)).toBeNull();
  });
});
