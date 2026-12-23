/**
 * The system's permission catalog: the single source of truth.
 *
 * It is a matrix, like the role editor shows it: sections (Catalog, Sales…) hold modules
 * (Products, Colors…), and each module has permissions for some of the actions
 * (access, create, update, delete) plus named special ones.
 *
 * To add one: add it here (and its module to PERMISSION_SECTIONS if it's new) and run
 * `npm run db:seed`, which syncs it with the database. Controllers require it with
 * `@RequirePermission(PERMISSIONS.USERS_CREATE)`.
 */

/** Columns of the matrix. `special` is a named action that isn't one of the other four. */
export const PERMISSION_ACTIONS = ['access', 'create', 'update', 'delete', 'special'] as const;
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export interface PermissionDefinition {
  code: string;
  module: string;
  action: PermissionAction;
  description: string;
  /** Short name for a special permission, shown in its cell (e.g. "Assign roles"). */
  label?: string;
}

/** Sections and modules of the matrix, in menu order. Every permission's module is listed here. */
export const PERMISSION_SECTIONS = [
  {
    code: 'catalog',
    label: 'Catalog',
    modules: [
      { code: 'products', label: 'Products' },
      { code: 'categories', label: 'Categories' },
      { code: 'colors', label: 'Colors' },
      { code: 'stem-lengths', label: 'Stem lengths' },
      { code: 'box-types', label: 'Box types' },
    ],
  },
  {
    code: 'sales',
    label: 'Sales',
    modules: [{ code: 'quote-requests', label: 'Requests' }],
  },
  {
    code: 'website',
    label: 'Website',
    modules: [
      { code: 'site-home', label: 'Home' },
      { code: 'site-catalog', label: 'Shop all' },
      { code: 'site-farm', label: 'Our Farm' },
      { code: 'site-quality', label: 'Quality' },
      { code: 'site-how-to-buy', label: 'How to Buy' },
      { code: 'site-faq', label: 'FAQ' },
      { code: 'site-contact', label: 'Contact Us' },
      { code: 'site-legal', label: 'Legal' },
    ],
  },
  {
    code: 'settings',
    label: 'Settings',
    modules: [
      { code: 'users', label: 'Users' },
      { code: 'roles', label: 'Roles & permissions' },
      { code: 'mail', label: 'Email' },
    ],
  },
] as const;

export const PERMISSION_CATALOG = {
  // ---- Catalog ----
  PRODUCTS_READ: { code: 'products.read', module: 'products', action: 'access', description: 'View products' },
  PRODUCTS_CREATE: { code: 'products.create', module: 'products', action: 'create', description: 'Create products' },
  PRODUCTS_UPDATE: {
    code: 'products.update',
    module: 'products',
    action: 'update',
    description: 'Edit products, their photos, their order and whether they are active',
  },
  PRODUCTS_DELETE: { code: 'products.delete', module: 'products', action: 'delete', description: 'Delete products' },

  CATEGORIES_READ: {
    code: 'categories.read',
    module: 'categories',
    action: 'access',
    description: 'View product categories',
  },
  CATEGORIES_CREATE: {
    code: 'categories.create',
    module: 'categories',
    action: 'create',
    description: 'Create product categories',
  },
  CATEGORIES_UPDATE: {
    code: 'categories.update',
    module: 'categories',
    action: 'update',
    description: 'Rename, activate and deactivate product categories',
  },
  CATEGORIES_DELETE: {
    code: 'categories.delete',
    module: 'categories',
    action: 'delete',
    description: 'Delete categories no product uses',
  },

  COLORS_READ: { code: 'colors.read', module: 'colors', action: 'access', description: 'View colors' },
  COLORS_CREATE: { code: 'colors.create', module: 'colors', action: 'create', description: 'Create colors' },
  COLORS_UPDATE: {
    code: 'colors.update',
    module: 'colors',
    action: 'update',
    description: 'Edit, activate and deactivate colors',
  },
  COLORS_DELETE: {
    code: 'colors.delete',
    module: 'colors',
    action: 'delete',
    description: 'Delete colors no product uses',
  },

  STEM_LENGTHS_READ: {
    code: 'stem-lengths.read',
    module: 'stem-lengths',
    action: 'access',
    description: 'View stem lengths',
  },
  STEM_LENGTHS_CREATE: {
    code: 'stem-lengths.create',
    module: 'stem-lengths',
    action: 'create',
    description: 'Create stem lengths',
  },
  STEM_LENGTHS_UPDATE: {
    code: 'stem-lengths.update',
    module: 'stem-lengths',
    action: 'update',
    description: 'Edit, activate and deactivate stem lengths',
  },
  STEM_LENGTHS_DELETE: {
    code: 'stem-lengths.delete',
    module: 'stem-lengths',
    action: 'delete',
    description: 'Delete stem lengths no product uses',
  },

  BOX_TYPES_READ: { code: 'box-types.read', module: 'box-types', action: 'access', description: 'View box types' },
  BOX_TYPES_CREATE: {
    code: 'box-types.create',
    module: 'box-types',
    action: 'create',
    description: 'Create box types',
  },
  BOX_TYPES_UPDATE: {
    code: 'box-types.update',
    module: 'box-types',
    action: 'update',
    description: 'Edit, activate and deactivate box types',
  },
  BOX_TYPES_DELETE: {
    code: 'box-types.delete',
    module: 'box-types',
    action: 'delete',
    description: 'Delete box types no product uses',
  },

  // ---- Sales ----
  QUOTE_REQUESTS_READ: {
    code: 'quote-requests.read',
    module: 'quote-requests',
    action: 'access',
    description: "View the site's quote requests",
  },
  QUOTE_REQUESTS_UPDATE: {
    code: 'quote-requests.update',
    module: 'quote-requests',
    action: 'update',
    description: 'Change the status of quote requests',
  },
  QUOTE_REQUESTS_DELETE: {
    code: 'quote-requests.delete',
    module: 'quote-requests',
    action: 'delete',
    description: 'Delete quote requests',
  },

  // ---- Website: one module per site page; editing covers adding and removing its items ----
  SITE_HOME_READ: {
    code: 'site-home.read',
    module: 'site-home',
    action: 'access',
    description: 'View the Home page content (hero, product lines, origin, certifications, how to buy)',
  },
  SITE_HOME_UPDATE: {
    code: 'site-home.update',
    module: 'site-home',
    action: 'update',
    description: 'Edit the Home page content',
  },
  SITE_CATALOG_READ: {
    code: 'site-catalog.read',
    module: 'site-catalog',
    action: 'access',
    description: 'View the Shop all page content',
  },
  SITE_CATALOG_UPDATE: {
    code: 'site-catalog.update',
    module: 'site-catalog',
    action: 'update',
    description: 'Edit the Shop all page content',
  },
  SITE_FARM_READ: {
    code: 'site-farm.read',
    module: 'site-farm',
    action: 'access',
    description: 'View the Our Farm page content',
  },
  SITE_FARM_UPDATE: {
    code: 'site-farm.update',
    module: 'site-farm',
    action: 'update',
    description: 'Edit the Our Farm page content',
  },
  SITE_QUALITY_READ: {
    code: 'site-quality.read',
    module: 'site-quality',
    action: 'access',
    description: 'View the Quality page content',
  },
  SITE_QUALITY_UPDATE: {
    code: 'site-quality.update',
    module: 'site-quality',
    action: 'update',
    description: 'Edit the Quality page content',
  },
  SITE_HOW_TO_BUY_READ: {
    code: 'site-how-to-buy.read',
    module: 'site-how-to-buy',
    action: 'access',
    description: 'View the How to Buy page content',
  },
  SITE_HOW_TO_BUY_UPDATE: {
    code: 'site-how-to-buy.update',
    module: 'site-how-to-buy',
    action: 'update',
    description: 'Edit the How to Buy page content',
  },
  SITE_FAQ_READ: { code: 'site-faq.read', module: 'site-faq', action: 'access', description: 'View the FAQ page content' },
  SITE_FAQ_UPDATE: {
    code: 'site-faq.update',
    module: 'site-faq',
    action: 'update',
    description: 'Edit the FAQ page content',
  },
  SITE_CONTACT_READ: {
    code: 'site-contact.read',
    module: 'site-contact',
    action: 'access',
    description: 'View the Contact Us page content',
  },
  SITE_CONTACT_UPDATE: {
    code: 'site-contact.update',
    module: 'site-contact',
    action: 'update',
    description: 'Edit the Contact Us page content',
  },
  SITE_LEGAL_READ: {
    code: 'site-legal.read',
    module: 'site-legal',
    action: 'access',
    description: 'View the Privacy Policy and Terms of Use',
  },
  SITE_LEGAL_UPDATE: {
    code: 'site-legal.update',
    module: 'site-legal',
    action: 'update',
    description: 'Edit the Privacy Policy and Terms of Use',
  },

  // ---- Settings ----
  USERS_READ: { code: 'users.read', module: 'users', action: 'access', description: 'View users' },
  USERS_CREATE: { code: 'users.create', module: 'users', action: 'create', description: 'Create users' },
  USERS_UPDATE: {
    code: 'users.update',
    module: 'users',
    action: 'update',
    description: 'Edit users and activate or deactivate them',
  },
  USERS_DELETE: { code: 'users.delete', module: 'users', action: 'delete', description: 'Delete users' },
  USERS_ASSIGN_ROLES: {
    code: 'users.assign-roles',
    module: 'users',
    action: 'special',
    label: 'Assign roles',
    description: 'Assign roles to users',
  },
  USERS_RESET_PASSWORD: {
    code: 'users.reset-password',
    module: 'users',
    action: 'special',
    label: 'Reset passwords',
    description: "Reset other users' passwords",
  },

  ROLES_READ: {
    code: 'roles.read',
    module: 'roles',
    action: 'access',
    description: 'View roles and the permission catalog',
  },
  ROLES_CREATE: { code: 'roles.create', module: 'roles', action: 'create', description: 'Create roles' },
  ROLES_UPDATE: { code: 'roles.update', module: 'roles', action: 'update', description: 'Edit roles' },
  ROLES_DELETE: { code: 'roles.delete', module: 'roles', action: 'delete', description: 'Delete roles' },

  MAIL_READ: {
    code: 'mail.read',
    module: 'mail',
    action: 'access',
    description: 'View the email settings (SMTP server and who receives the quote requests)',
  },
  MAIL_UPDATE: {
    code: 'mail.update',
    module: 'mail',
    action: 'update',
    description: 'Change the SMTP server and the recipients, and send a test email',
  },
  ROLES_ASSIGN_PERMISSIONS: {
    code: 'roles.assign-permissions',
    module: 'roles',
    action: 'special',
    label: 'Assign permissions',
    description: 'Assign permissions to roles',
  },
} as const satisfies Record<string, PermissionDefinition>;

type Catalog = typeof PERMISSION_CATALOG;
export type PermissionKey = keyof Catalog;
export type PermissionCode = Catalog[PermissionKey]['code'];

/** `PERMISSIONS.USERS_CREATE === 'users.create'` */
export const PERMISSIONS = Object.fromEntries(
  Object.entries(PERMISSION_CATALOG).map(([key, p]) => [key, p.code]),
) as { [K in PermissionKey]: Catalog[K]['code'] };

export const ALL_PERMISSIONS: readonly PermissionDefinition[] = Object.values(PERMISSION_CATALOG);
export const ALL_PERMISSION_CODES: string[] = ALL_PERMISSIONS.map((p) => p.code);

const codesOf = (module: string, actions: readonly PermissionAction[]): string[] =>
  ALL_PERMISSIONS.filter((p) => p.module === module && actions.includes(p.action)).map((p) => p.code);
const siteModules = PERMISSION_SECTIONS.find((s) => s.code === 'website')!.modules.map((m) => m.code);

/**
 * Codes that no longer exist and what they became. The seed gives every role that had one
 * its replacements before deleting it, so splitting a permission doesn't take access away.
 */
export const RETIRED_PERMISSIONS: Readonly<Record<string, readonly string[]>> = {
  ...Object.fromEntries(
    (['read', 'create', 'update', 'delete'] as const).map((verb) => [
      `product-options.${verb}`,
      ['colors', 'stem-lengths', 'box-types'].map((module) => `${module}.${verb}`),
    ]),
  ),
  'site-content.update': siteModules.flatMap((module) => codesOf(module, ['access', 'update'])),
  'permissions.read': ['roles.read'],
};

/** System role with full access; it can't be deleted nor its permissions edited. */
export const SUPER_ADMIN_ROLE = 'SUPER_ADMIN';
