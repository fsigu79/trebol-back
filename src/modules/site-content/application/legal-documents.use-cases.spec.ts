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

describe('Legal documents', () => {
  it('unedited, returns the design texts', async () => {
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

  it('saves trimmed, removes extra blank lines and leaves the other document alone', async () => {
    const { get, update } = setup();
    await update.execute(
      'privacy-policy',
      content('  One.  \r\n\r\n\r\n\r\n- a\n- b  '),
    );
    const saved = await get.execute('privacy-policy');
    expect(saved).toMatchObject({
      title: 'Privacy Policy',
      subtitle: 'How we protect it.',
      lastUpdated: '2026-12-14',
      sections: [{ title: 'Who We Are', body: 'One.\n\n- a\n- b' }],
    });
    expect(saved.updatedAt).toBeInstanceOf(Date);
    expect((await get.execute('terms-of-use')).updatedAt).toBeNull();
  });

  it('accepts site links, mailto and https; rejects javascript:', async () => {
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

  it('requires a title, a date and complete sections', async () => {
    const { update } = setup();
    await expect(
      update.execute('privacy-policy', { ...content('x'), lastUpdated: ' ' }),
    ).rejects.toThrow('date');
    for (const lastUpdated of ['December 14, 2026', '2026-02-30', '1999-12-31', '2999-01-01']) {
      await expect(
        update.execute('privacy-policy', { ...content('x'), lastUpdated }),
      ).rejects.toThrow('date');
    }
    await expect(
      update.execute('privacy-policy', content('   ')),
    ).rejects.toThrow('Section 1');
    await expect(
      update.execute('privacy-policy', { ...content('x'), sections: [] }),
    ).rejects.toThrow(BusinessRuleError);
  });

  it('reads text stored earlier as a date; a placeholder has no date', () => {
    expect(parseStoredLegalDate('December 14, 2026')).toBe('2026-12-14');
    expect(parseStoredLegalDate(' march 3, 2025 ')).toBe('2025-03-03');
    expect(parseStoredLegalDate('2026-12-14')).toBe('2026-12-14');
    expect(parseStoredLegalDate('[date]')).toBeNull();
    expect(parseStoredLegalDate('February 30, 2026')).toBeNull();
    expect(parseStoredLegalDate(undefined)).toBeNull();
  });
});
