/**
 * Catálogo de permisos del sistema: la única fuente de verdad.
 * Para agregar uno: añádelo aquí y ejecuta `npm run db:seed`, que lo sincroniza con la base.
 * Los controladores lo exigen con `@RequirePermission(PERMISSIONS.USERS_CREATE)`.
 */
export const PERMISSION_CATALOG = {
  USERS_READ: {
    code: 'users.read',
    module: 'users',
    description: 'Ver usuarios',
  },
  USERS_CREATE: {
    code: 'users.create',
    module: 'users',
    description: 'Crear usuarios',
  },
  USERS_UPDATE: {
    code: 'users.update',
    module: 'users',
    description: 'Editar usuarios y activarlos o desactivarlos',
  },
  USERS_DELETE: {
    code: 'users.delete',
    module: 'users',
    description: 'Eliminar usuarios',
  },
  USERS_ASSIGN_ROLES: {
    code: 'users.assign-roles',
    module: 'users',
    description: 'Asignar roles a usuarios',
  },
  USERS_RESET_PASSWORD: {
    code: 'users.reset-password',
    module: 'users',
    description: 'Restablecer la contraseña de otros usuarios',
  },

  ROLES_READ: { code: 'roles.read', module: 'roles', description: 'Ver roles' },
  ROLES_CREATE: {
    code: 'roles.create',
    module: 'roles',
    description: 'Crear roles',
  },
  ROLES_UPDATE: {
    code: 'roles.update',
    module: 'roles',
    description: 'Editar roles',
  },
  ROLES_DELETE: {
    code: 'roles.delete',
    module: 'roles',
    description: 'Eliminar roles',
  },
  ROLES_ASSIGN_PERMISSIONS: {
    code: 'roles.assign-permissions',
    module: 'roles',
    description: 'Asignar permisos a roles',
  },

  PERMISSIONS_READ: {
    code: 'permissions.read',
    module: 'permissions',
    description: 'Ver el catálogo de permisos',
  },

  CATEGORIES_READ: {
    code: 'categories.read',
    module: 'categories',
    description: 'Ver categorías de productos',
  },
  CATEGORIES_CREATE: {
    code: 'categories.create',
    module: 'categories',
    description: 'Crear categorías de productos',
  },
  CATEGORIES_UPDATE: {
    code: 'categories.update',
    module: 'categories',
    description: 'Renombrar categorías de productos',
  },
  CATEGORIES_DELETE: {
    code: 'categories.delete',
    module: 'categories',
    description: 'Eliminar categorías que ningún producto use',
  },

  PRODUCTS_READ: {
    code: 'products.read',
    module: 'products',
    description: 'Ver productos',
  },
  PRODUCTS_CREATE: {
    code: 'products.create',
    module: 'products',
    description: 'Crear productos',
  },
  PRODUCTS_UPDATE: {
    code: 'products.update',
    module: 'products',
    description: 'Editar productos, sus fotos, su orden y si están activos',
  },
  PRODUCTS_DELETE: {
    code: 'products.delete',
    module: 'products',
    description: 'Eliminar productos',
  },

  PRODUCT_OPTIONS_READ: {
    code: 'product-options.read',
    module: 'product-options',
    description: 'Ver colores, largos de tallo y tipos de caja',
  },
  PRODUCT_OPTIONS_CREATE: {
    code: 'product-options.create',
    module: 'product-options',
    description: 'Crear colores, largos de tallo y tipos de caja',
  },
  PRODUCT_OPTIONS_UPDATE: {
    code: 'product-options.update',
    module: 'product-options',
    description: 'Editar, activar y desactivar colores, largos de tallo y tipos de caja',
  },
  PRODUCT_OPTIONS_DELETE: {
    code: 'product-options.delete',
    module: 'product-options',
    description: 'Eliminar colores, largos de tallo y tipos de caja que ningún producto use',
  },

  QUOTE_REQUESTS_READ: {
    code: 'quote-requests.read',
    module: 'quote-requests',
    description: 'Ver las solicitudes de cotización del sitio',
  },
  QUOTE_REQUESTS_UPDATE: {
    code: 'quote-requests.update',
    module: 'quote-requests',
    description: 'Cambiar el estado de las solicitudes de cotización',
  },
  QUOTE_REQUESTS_DELETE: {
    code: 'quote-requests.delete',
    module: 'quote-requests',
    description: 'Eliminar solicitudes de cotización',
  },

  SITE_CONTENT_UPDATE: {
    code: 'site-content.update',
    module: 'site-content',
    description: 'Editar el contenido del sitio web (home)',
  },
} as const;

type Catalog = typeof PERMISSION_CATALOG;
export type PermissionKey = keyof Catalog;
export type PermissionCode = Catalog[PermissionKey]['code'];

/** `PERMISSIONS.USERS_CREATE === 'users.create'` */
export const PERMISSIONS = Object.fromEntries(
  Object.entries(PERMISSION_CATALOG).map(([key, p]) => [key, p.code]),
) as { [K in PermissionKey]: Catalog[K]['code'] };

export const ALL_PERMISSIONS = Object.values(PERMISSION_CATALOG);
export const ALL_PERMISSION_CODES: string[] = ALL_PERMISSIONS.map(
  (p) => p.code,
);

/** Rol del sistema con acceso total; no se puede borrar ni editar sus permisos. */
export const SUPER_ADMIN_ROLE = 'SUPER_ADMIN';
