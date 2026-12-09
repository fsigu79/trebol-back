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

describe('Colores', () => {
  const setup = () => {
    const repo = inMemoryColorRepository();
    return { repo, colors: new ColorUseCases(repo) };
  };

  it('crea con el nombre limpio y el código en mayúsculas; lista por nombre', async () => {
    const { colors } = setup();
    await colors.create({ name: 'rojo', hex: '#c8102e' });
    const c = await colors.create({ name: '  Blanco   hueso ', hex: '#ffffff' });
    expect(c).toEqual({
      id: c.id,
      name: 'Blanco hueso',
      hex: '#FFFFFF',
      isActive: true,
      productCount: 0,
      updatedAt: expect.any(Date),
    });
    await colors.create({ name: 'Amarillo', hex: '#FFD700' });
    expect((await colors.list()).map((x) => x.name)).toEqual(['Amarillo', 'Blanco hueso', 'rojo']);
  });

  it('rechaza nombre vacío o largo, código inválido y nombres repetidos', async () => {
    const { colors } = setup();
    await expect(colors.create({ name: '  ', hex: '#FFFFFF' })).rejects.toThrow(BusinessRuleError);
    await expect(colors.create({ name: 'x'.repeat(41), hex: '#FFFFFF' })).rejects.toThrow(BusinessRuleError);
    await expect(colors.create({ name: 'Rojo', hex: 'rojo' })).rejects.toThrow(/#RRGGBB/);
    const rojo = await colors.create({ name: 'Rojo', hex: '#FF0000' });
    await expect(colors.create({ name: 'ROJO', hex: '#EE0000' })).rejects.toThrow(ConflictError);
    const azul = await colors.create({ name: 'Azul', hex: '#0000FF' });
    await expect(colors.update(azul.id, { name: 'rojo', hex: '#0000FF' })).rejects.toThrow(ConflictError);
    // El mismo color sí puede cambiar mayúsculas y código.
    expect(await colors.update(rojo.id, { name: 'ROJO', hex: '#aa0000' })).toMatchObject({
      name: 'ROJO',
      hex: '#AA0000',
    });
  });

  it('se desactiva y se vuelve a activar', async () => {
    const { colors } = setup();
    const c = await colors.create({ name: 'Rojo', hex: '#FF0000' });
    expect(await colors.setActive(c.id, false)).toMatchObject({ id: c.id, isActive: false });
    expect((await colors.list())[0].isActive).toBe(false);
    expect((await colors.setActive(c.id, true)).isActive).toBe(true);
  });

  it('editar, activar o borrar uno que no existe da NotFound', async () => {
    const { colors } = setup();
    await expect(colors.update(MISSING, { name: 'X', hex: '#000000' })).rejects.toThrow(NotFoundError);
    await expect(colors.setActive(MISSING, false)).rejects.toThrow(NotFoundError);
    await expect(colors.remove(MISSING)).rejects.toThrow(NotFoundError);
  });

  it('no borra un color que usan productos', async () => {
    const { repo, colors } = setup();
    const c = await colors.create({ name: 'Rojo', hex: '#FF0000' });
    repo.usage.set(c.id, 2);
    await expect(colors.remove(c.id)).rejects.toThrow(
      '2 productos usan este color. Quítaselo antes de borrarlo.',
    );
    repo.usage.set(c.id, 1);
    await expect(colors.remove(c.id)).rejects.toThrow(/^Un producto usa este color/);
    repo.usage.set(c.id, 0);
    await colors.remove(c.id);
    expect(await colors.list()).toEqual([]);
  });
});

describe('Largos de tallo', () => {
  const setup = () => {
    const repo = inMemoryStemLengthRepository();
    return { repo, lengths: new StemLengthUseCases(repo) };
  };

  it('lista en orden natural ("40 CM" < "50-60 CM" < "100 CM")', async () => {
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

  it('limpia el texto; detalle vacío queda en null; la medida no se repite', async () => {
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

  it('no borra un largo en uso', async () => {
    const { repo, lengths } = setup();
    const l = await lengths.create({ label: '40 CM', detail: null });
    repo.usage.set(l.id, 3);
    await expect(lengths.remove(l.id)).rejects.toThrow(/3 productos usan este largo de tallo/);
  });
});

describe('Tipos de caja', () => {
  const setup = () => {
    const repo = inMemoryBoxTypeRepository();
    return { repo, boxes: new BoxTypeUseCases(repo) };
  };

  it('crea, lista por nombre sin distinguir mayúsculas y no repite nombres', async () => {
    const { boxes } = setup();
    await boxes.create({ name: 'QB', detail: 'Quarter box' });
    await boxes.create({ name: 'eb 90CM', detail: 'Eight box' });
    await boxes.create({ name: 'HB', detail: null });
    expect((await boxes.list()).map((b) => b.name)).toEqual(['eb 90CM', 'HB', 'QB']);
    await expect(boxes.create({ name: 'EB 90cm', detail: null })).rejects.toThrow(
      'Ya existe un tipo de caja con ese nombre',
    );
  });

  it('no borra un tipo de caja en uso', async () => {
    const { repo, boxes } = setup();
    const b = await boxes.create({ name: 'HB', detail: null });
    repo.usage.set(b.id, 1);
    await expect(boxes.remove(b.id)).rejects.toThrow(ConflictError);
    repo.usage.delete(b.id);
    await boxes.remove(b.id);
    await expect(boxes.remove(b.id)).rejects.toThrow(NotFoundError);
  });
});
