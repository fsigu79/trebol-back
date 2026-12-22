import type { PermissionAction } from './permission-catalog.js';

/** A permission as the role editor shows it: one cell of the matrix. */
export interface Permission {
  code: string;
  action: PermissionAction;
  description: string;
  /** Short name of a special permission. */
  label?: string;
}

/** A row of the matrix: a module (screen) with its permissions. */
export interface PermissionModule {
  code: string;
  label: string;
  permissions: Permission[];
}

/** A collapsible group of rows: Catalog, Sales, Website, Settings. */
export interface PermissionSection {
  code: string;
  label: string;
  modules: PermissionModule[];
}
