import { describe, expect, it } from 'vitest';
import { ALL_PERMISSION_CODES, PERMISSION_SECTIONS, RETIRED_PERMISSIONS } from '../domain/permission-catalog.js';
import { ListPermissionsUseCase } from './list-permissions.use-case.js';

describe('ListPermissionsUseCase', () => {
  const sections = new ListPermissionsUseCase().execute();
  const listed = sections.flatMap((s) => s.modules.flatMap((m) => m.permissions.map((p) => p.code)));

  it('lists every permission exactly once, under a module of a section', () => {
    expect([...listed].sort()).toEqual([...ALL_PERMISSION_CODES].sort());
    expect(sections.map((s) => s.code)).toEqual(PERMISSION_SECTIONS.map((s) => s.code));
  });

  it('orders a module by column and names its special permissions', () => {
    const users = sections.flatMap((s) => s.modules).find((m) => m.code === 'users')!;
    expect(users.permissions.map((p) => p.action)).toEqual([
      'access',
      'create',
      'update',
      'delete',
      'special',
      'special',
    ]);
    expect(users.permissions.filter((p) => p.action === 'special').map((p) => p.label)).toEqual([
      'Assign roles',
      'Reset passwords',
    ]);
  });

  it('every module of a section has at least one permission', () => {
    for (const module of sections.flatMap((s) => s.modules)) expect(module.permissions.length).toBeGreaterThan(0);
  });

  it('retired codes are gone and map only to existing ones', () => {
    for (const [old, replacements] of Object.entries(RETIRED_PERMISSIONS)) {
      expect(ALL_PERMISSION_CODES).not.toContain(old);
      expect(replacements.length).toBeGreaterThan(0);
      for (const code of replacements) expect(ALL_PERMISSION_CODES).toContain(code);
    }
    expect(RETIRED_PERMISSIONS['site-content.update']).toContain('site-faq.update');
    expect(RETIRED_PERMISSIONS['product-options.delete']).toEqual([
      'colors.delete',
      'stem-lengths.delete',
      'box-types.delete',
    ]);
  });
});
