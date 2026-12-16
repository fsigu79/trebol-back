/**
 * The system's permission catalog: the single source of truth.
 * To add one: add it here and run `npm run db:seed`, which syncs it with the database.
 * Controllers require it with `@RequirePermission(PERMISSIONS.USERS_CREATE)`.
 */
export const PERMISSION_CATALOG = {
  USERS_READ: {
    code: 'users.read',
    module: 'users',
    description: 'View users',
  },
  USERS_CREATE: {
    code: 'users.create',
    module: 'users',
    description: 'Create users',
  },
  USERS_UPDATE: {
    code: 'users.update',
    module: 'users',
    description: 'Edit users and activate or deactivate them',
  },
  USERS_DELETE: {
    code: 'users.delete',
    module: 'users',
    description: 'Delete users',
  },
  USERS_ASSIGN_ROLES: {
    code: 'users.assign-roles',
    module: 'users',
    description: 'Assign roles to users',
  },
  USERS_RESET_PASSWORD: {
    code: 'users.reset-password',
    module: 'users',
    description: "Reset other users' passwords",
  },

  ROLES_READ: { code: 'roles.read', module: 'roles', description: 'View roles' },
  ROLES_CREATE: {
    code: 'roles.create',
    module: 'roles',
    description: 'Create roles',
  },
  ROLES_UPDATE: {
    code: 'roles.update',
    module: 'roles',
    description: 'Edit roles',
  },
  ROLES_DELETE: {
    code: 'roles.delete',
    module: 'roles',
    description: 'Delete roles',
  },
  ROLES_ASSIGN_PERMISSIONS: {
    code: 'roles.assign-permissions',
    module: 'roles',
    description: 'Assign permissions to roles',
  },

  PERMISSIONS_READ: {
    code: 'permissions.read',
    module: 'permissions',
    description: 'View the permission catalog',
  },

  CATEGORIES_READ: {
    code: 'categories.read',
    module: 'categories',
    description: 'View product categories',
  },
  CATEGORIES_CREATE: {
    code: 'categories.create',
    module: 'categories',
    description: 'Create product categories',
  },
  CATEGORIES_UPDATE: {
    code: 'categories.update',
    module: 'categories',
    description: 'Rename product categories',
  },
  CATEGORIES_DELETE: {
    code: 'categories.delete',
    module: 'categories',
    description: 'Delete categories no product uses',
  },

  PRODUCTS_READ: {
    code: 'products.read',
    module: 'products',
    description: 'View products',
  },
  PRODUCTS_CREATE: {
    code: 'products.create',
    module: 'products',
    description: 'Create products',
  },
  PRODUCTS_UPDATE: {
    code: 'products.update',
    module: 'products',
    description: 'Edit products, their photos, their order and whether they are active',
  },
  PRODUCTS_DELETE: {
    code: 'products.delete',
    module: 'products',
    description: 'Delete products',
  },

  PRODUCT_OPTIONS_READ: {
    code: 'product-options.read',
    module: 'product-options',
    description: 'View colors, stem lengths and box types',
  },
  PRODUCT_OPTIONS_CREATE: {
    code: 'product-options.create',
    module: 'product-options',
    description: 'Create colors, stem lengths and box types',
  },
  PRODUCT_OPTIONS_UPDATE: {
    code: 'product-options.update',
    module: 'product-options',
    description: 'Edit, activate and deactivate colors, stem lengths and box types',
  },
  PRODUCT_OPTIONS_DELETE: {
    code: 'product-options.delete',
    module: 'product-options',
    description: 'Delete colors, stem lengths and box types no product uses',
  },

  QUOTE_REQUESTS_READ: {
    code: 'quote-requests.read',
    module: 'quote-requests',
    description: "View the site's quote requests",
  },
  QUOTE_REQUESTS_UPDATE: {
    code: 'quote-requests.update',
    module: 'quote-requests',
    description: 'Change the status of quote requests',
  },
  QUOTE_REQUESTS_DELETE: {
    code: 'quote-requests.delete',
    module: 'quote-requests',
    description: 'Delete quote requests',
  },

  SITE_CONTENT_UPDATE: {
    code: 'site-content.update',
    module: 'site-content',
    description: 'Edit the website content (home)',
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

/** System role with full access; it can't be deleted nor its permissions edited. */
export const SUPER_ADMIN_ROLE = 'SUPER_ADMIN';
