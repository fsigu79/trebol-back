import { describe, expect, it } from 'vitest';
import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
} from '../../../shared/domain/domain.error.js';
import {
  inMemoryBoxTypeRepository,
  inMemoryColorRepository,
  inMemoryStemLengthRepository,
} from '../testing/in-memory-product-option.repository.js';
import { BoxTypeUseCases, ColorUseCases, StemLengthUseCases } from './product-options.use-cases.js';

const MISSING = '00000000-0000-4000-8000-000000000000';

describe('Colors', () => {
  const setup = () => {
    const repo = inMemoryColorRepository();
    return { repo, colors: new ColorUseCases(repo) };
  };

  it('creates with a clean name and an uppercase code; lists by name', async () => {
    const { colors } = setup();
    await colors.create({ name: 'red', hex: '#c8102e' });
    const c = await colors.create({ name: '  Bone   white ', hex: '#ffffff' });
    expect(c).toEqual({
      id: c.id,
      name: 'Bone white',
      hex: '#FFFFFF',
      isActive: true,
      productCount: 0,
      updatedAt: expect.any(Date),
    });
    await colors.create({ name: 'Amber', hex: '#FFD700' });
    expect((await colors.list()).map((x) => x.name)).toEqual(['Amber', 'Bone white', 'red']);
  });

  it('rejects an empty or long name, an invalid code and duplicate names', async () => {
    const { colors } = setup();
    await expect(colors.create({ name: '  ', hex: '#FFFFFF' })).rejects.toThrow(BusinessRuleError);
    await expect(colors.create({ name: 'x'.repeat(41), hex: '#FFFFFF' })).rejects.toThrow(BusinessRuleError);
    await expect(colors.create({ name: 'Red', hex: 'red' })).rejects.toThrow(/#RRGGBB/);
    const red = await colors.create({ name: 'Red', hex: '#FF0000' });
    await expect(colors.create({ name: 'RED', hex: '#EE0000' })).rejects.toThrow(ConflictError);
    const blue = await colors.create({ name: 'Blue', hex: '#0000FF' });
    await expect(colors.update(blue.id, { name: 'red', hex: '#0000FF' })).rejects.toThrow(ConflictError);
    // The same color can change its casing and code.
    expect(await colors.update(red.id, { name: 'RED', hex: '#aa0000' })).toMatchObject({
      name: 'RED',
      hex: '#AA0000',
    });
  });

  it('is deactivated and activated again', async () => {
    const { colors } = setup();
    const c = await colors.create({ name: 'Red', hex: '#FF0000' });
    expect(await colors.setActive(c.id, false)).toMatchObject({ id: c.id, isActive: false });
    expect((await colors.list())[0].isActive).toBe(false);
    expect((await colors.setActive(c.id, true)).isActive).toBe(true);
  });

  it('editing, activating or deleting a missing one gives NotFound', async () => {
    const { colors } = setup();
    await expect(colors.update(MISSING, { name: 'X', hex: '#000000' })).rejects.toThrow(NotFoundError);
    await expect(colors.setActive(MISSING, false)).rejects.toThrow(NotFoundError);
    await expect(colors.remove(MISSING)).rejects.toThrow(NotFoundError);
  });

  it('does not delete a color used by products', async () => {
    const { repo, colors } = setup();
    const c = await colors.create({ name: 'Red', hex: '#FF0000' });
    repo.usage.set(c.id, 2);
    await expect(colors.remove(c.id)).rejects.toThrow(
      '2 products use this color. Unassign it before deleting it.',
    );
    repo.usage.set(c.id, 1);
    await expect(colors.remove(c.id)).rejects.toThrow(/^One product uses this color/);
    repo.usage.set(c.id, 0);
    await colors.remove(c.id);
    expect(await colors.list()).toEqual([]);
  });
});

describe('Stem lengths', () => {
  const setup = () => {
    const repo = inMemoryStemLengthRepository();
    return { repo, lengths: new StemLengthUseCases(repo) };
  };

  it('lists in natural order ("40 CM" < "50-60 CM" < "100 CM")', async () => {
    const { lengths } = setup();
    for (const label of ['100 CM', '70CM', '40 CM', '50-60 CM', '9 cm']) {
      await lengths.create({ label, detail: null });
    }
    expect((await lengths.list()).map((l) => l.label)).toEqual([
      '9 cm',
      '40 CM',
      '50-60 CM',
      '70CM',
      '100 CM',
    ]);
  });

  it('cleans the text; an empty detail becomes null; the length cannot repeat', async () => {
    const { lengths } = setup();
    const l = await lengths.create({ label: ' 40   CM ', detail: '  16   inches ' });
    expect(l).toMatchObject({ label: '40 CM', detail: '16 inches', productCount: 0 });
    const other = await lengths.create({ label: '50 CM', detail: '   ' });
    expect(other.detail).toBeNull();
    await expect(lengths.create({ label: '40 cm', detail: null })).rejects.toThrow(ConflictError);
    await expect(lengths.update(other.id, { label: '40 CM', detail: null })).rejects.toThrow(ConflictError);
    await expect(lengths.create({ label: 'X', detail: 'd'.repeat(61) })).rejects.toThrow(BusinessRuleError);
    expect(await lengths.update(other.id, { label: '60 CM', detail: '24 inches' })).toMatchObject({
      label: '60 CM',
      detail: '24 inches',
    });
  });

  it('does not delete a stem length in use', async () => {
    const { repo, lengths } = setup();
    const l = await lengths.create({ label: '40 CM', detail: null });
    repo.usage.set(l.id, 3);
    await expect(lengths.remove(l.id)).rejects.toThrow(/3 products use this stem length/);
  });
});

describe('Box types', () => {
  const setup = () => {
    const repo = inMemoryBoxTypeRepository();
    return { repo, boxes: new BoxTypeUseCases(repo) };
  };

  it('creates, lists by name case-insensitively and does not repeat names', async () => {
    const { boxes } = setup();
    await boxes.create({ name: 'QB', detail: 'Quarter box' });
    await boxes.create({ name: 'eb 90CM', detail: 'Eight box' });
    await boxes.create({ name: 'HB', detail: null });
    expect((await boxes.list()).map((b) => b.name)).toEqual(['eb 90CM', 'HB', 'QB']);
    await expect(boxes.create({ name: 'EB 90cm', detail: null })).rejects.toThrow(
      'A box type with that name already exists',
    );
  });

  it('does not delete a box type in use', async () => {
    const { repo, boxes } = setup();
    const b = await boxes.create({ name: 'HB', detail: null });
    repo.usage.set(b.id, 1);
    await expect(boxes.remove(b.id)).rejects.toThrow(ConflictError);
    repo.usage.delete(b.id);
    await boxes.remove(b.id);
    await expect(boxes.remove(b.id)).rejects.toThrow(NotFoundError);
  });
});
