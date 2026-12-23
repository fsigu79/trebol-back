import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

/*
 * Convention (docs/database-naming.md): columns `<prefix>_<column>`, with prefix = first 3
 * letters of each word of the table. Constraints and indexes with explicit names:
 * PK `<prefix>_pkey`, FK `<column>_fkey`, UNIQUE `<column>_key`, CHECK `<column>_check`,
 * indexes `<columns>_idx`. That's why PKs and FKs are declared below, in each table's list.
 */

/** `created_at` / `updated_at` with the table prefix. */
const timestamps = (prefix: string) => ({
  createdAt: timestamp(`${prefix}_created_at`, { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp(`${prefix}_updated_at`, { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/** System users, with their profile data. */
export const users = pgTable(
  'users',
  {
    id: uuid('use_id').notNull().defaultRandom(),
    email: varchar('use_email', { length: 255 }).notNull().unique('use_email_key'), // always lowercase
    passwordHash: text('use_password_hash').notNull(),
    firstName: varchar('use_first_name', { length: 100 }).notNull(),
    lastName: varchar('use_last_name', { length: 100 }).notNull(),
    phone: varchar('use_phone', { length: 30 }),
    avatarUrl: text('use_avatar_url'),
    isActive: boolean('use_is_active').notNull().default(true),
    lastLoginAt: timestamp('use_last_login_at', { withTimezone: true }),
    ...timestamps('use'),
  },
  (t) => [primaryKey({ name: 'use_pkey', columns: [t.id] })],
);

/** Roles (profiles). `isSystem` marks those that can't be deleted, like SUPER_ADMIN. */
export const roles = pgTable(
  'roles',
  {
    id: uuid('rol_id').notNull().defaultRandom(),
    code: varchar('rol_code', { length: 50 }).notNull().unique('rol_code_key'),
    name: varchar('rol_name', { length: 100 }).notNull(),
    description: text('rol_description'),
    isSystem: boolean('rol_is_system').notNull().default(false),
    ...timestamps('rol'),
  },
  (t) => [primaryKey({ name: 'rol_pkey', columns: [t.id] })],
);

/** Permission catalog. Synced from code by the seed (permission-catalog.ts). */
export const permissions = pgTable(
  'permissions',
  {
    code: varchar('per_code', { length: 100 }).notNull(), // e.g. "users.create"
    module: varchar('per_module', { length: 50 }).notNull(),
    description: text('per_description').notNull(),
  },
  (t) => [primaryKey({ name: 'per_pkey', columns: [t.code] })],
);

export const userRoles = pgTable(
  'user_roles',
  {
    userId: uuid('use_rol_use_id').notNull(),
    roleId: uuid('use_rol_rol_id').notNull(),
    assignedAt: timestamp('use_rol_assigned_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ name: 'use_rol_pkey', columns: [t.userId, t.roleId] }),
    foreignKey({ name: 'use_rol_use_id_fkey', columns: [t.userId], foreignColumns: [users.id] })
      .onDelete('cascade'),
    foreignKey({ name: 'use_rol_rol_id_fkey', columns: [t.roleId], foreignColumns: [roles.id] })
      .onDelete('cascade'),
    index('use_rol_rol_id_idx').on(t.roleId),
  ],
);

export const rolePermissions = pgTable(
  'role_permissions',
  {
    roleId: uuid('rol_per_rol_id').notNull(),
    permissionCode: varchar('rol_per_per_code', { length: 100 }).notNull(),
  },
  (t) => [
    primaryKey({ name: 'rol_per_pkey', columns: [t.roleId, t.permissionCode] }),
    foreignKey({ name: 'rol_per_rol_id_fkey', columns: [t.roleId], foreignColumns: [roles.id] })
      .onDelete('cascade'),
    foreignKey({
      name: 'rol_per_per_code_fkey',
      columns: [t.permissionCode],
      foreignColumns: [permissions.code],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    index('rol_per_per_code_idx').on(t.permissionCode),
  ],
);

/**
 * Email settings, one row per key ('smtp'). `value` is encrypted (AES-256-GCM with
 * SETTINGS_ENCRYPTION_KEY): host, user and password can't be read from the database.
 */
export const mailSettings = pgTable(
  'mail_settings',
  {
    key: varchar('mai_set_key', { length: 50 }).notNull(),
    value: text('mai_set_value').notNull(),
    ...timestamps('mai_set'),
  },
  (t) => [primaryKey({ name: 'mai_set_pkey', columns: [t.key] })],
);

/** Users who receive the new quote request emails (only administrators can be picked). */
export const mailRecipients = pgTable(
  'mail_recipients',
  {
    userId: uuid('mai_rec_use_id').notNull(),
    createdAt: timestamp('mai_rec_created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: 'mai_rec_pkey', columns: [t.userId] }),
    foreignKey({ name: 'mai_rec_use_id_fkey', columns: [t.userId], foreignColumns: [users.id] })
      .onDelete('cascade'),
  ],
);

/** @nestjs/authentication refresh tokens (stored as SHA-256, never in plain text). */
export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: varchar('ref_tok_id', { length: 128 }).notNull(),
    familyId: varchar('ref_tok_family_id', { length: 128 }).notNull(),
    userId: uuid('ref_tok_use_id').notNull(),
    createdAt: timestamp('ref_tok_created_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('ref_tok_expires_at', { withTimezone: true }).notNull(),
    familyExpiresAt: timestamp('ref_tok_family_expires_at', {
      withTimezone: true,
    }).notNull(),
    usedAt: timestamp('ref_tok_used_at', { withTimezone: true }),
    claims: jsonb('ref_tok_claims').$type<Record<string, unknown>>(),
  },
  (t) => [
    primaryKey({ name: 'ref_tok_pkey', columns: [t.id] }),
    foreignKey({ name: 'ref_tok_use_id_fkey', columns: [t.userId], foreignColumns: [users.id] })
      .onDelete('cascade'),
    index('ref_tok_use_id_idx').on(t.userId),
    index('ref_tok_family_id_idx').on(t.familyId),
    index('ref_tok_family_expires_at_idx').on(t.familyExpiresAt),
  ],
);

/**
 * Admin sessions (@nestjs/authentication): the HttpOnly `__Host-sid` cookie carries a random
 * token and only its SHA-256 is stored here (`ses_id`). Deleting a user's rows signs them out
 * of all their devices.
 */
export const sessions = pgTable(
  'sessions',
  {
    id: varchar('ses_id', { length: 128 }).notNull(),
    userId: uuid('ses_use_id').notNull(),
    createdAt: timestamp('ses_created_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('ses_expires_at', { withTimezone: true }).notNull(),
    lastActiveAt: timestamp('ses_last_active_at', { withTimezone: true }).notNull(),
    mfa: jsonb('ses_mfa').$type<Record<string, unknown>>(),
    /** Browser and IP of the sign-in. */
    metadata: jsonb('ses_metadata').$type<Record<string, unknown>>(),
  },
  (t) => [
    primaryKey({ name: 'ses_pkey', columns: [t.id] }),
    foreignKey({ name: 'ses_use_id_fkey', columns: [t.userId], foreignColumns: [users.id] })
      .onDelete('cascade'),
    index('ses_use_id_idx').on(t.userId),
    index('ses_expires_at_idx').on(t.expiresAt),
  ],
);

/**
 * Editable website content, one row per section (e.g. 'home.hero').
 * Each section's domain validates the JSON shape before saving it.
 */
export const siteSections = pgTable(
  'site_sections',
  {
    key: varchar('sit_sec_key', { length: 100 }).notNull(),
    content: jsonb('sit_sec_content').$type<Record<string, unknown>>().notNull(),
    updatedAt: timestamp('sit_sec_updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [primaryKey({ name: 'sit_sec_pkey', columns: [t.key] })],
);

/** Revoked refresh token families (logout, detected theft, deactivated user). */
export const revokedTokenFamilies = pgTable(
  'revoked_token_families',
  {
    familyId: varchar('rev_tok_fam_family_id', { length: 128 }).notNull(),
    revokedAt: timestamp('rev_tok_fam_revoked_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ name: 'rev_tok_fam_pkey', columns: [t.familyId] })],
);

/**
 * Hero slides (carousel) of the trebol-web home. `position` orders the carousel
 * (0 = first); only active ones are published. `imageKey` is the key on the media disk.
 */
export const heroSlides = pgTable(
  'hero_slides',
  {
    id: uuid('her_sli_id').notNull().defaultRandom(),
    position: integer('her_sli_position').notNull(),
    isActive: boolean('her_sli_is_active').notNull().default(true),
    title: varchar('her_sli_title', { length: 120 }).notNull(),
    text: varchar('her_sli_text', { length: 400 }).notNull(),
    primaryCtaLabel: varchar('her_sli_primary_cta_label', { length: 40 }).notNull(),
    primaryCtaHref: varchar('her_sli_primary_cta_href', { length: 500 }).notNull(),
    secondaryCtaLabel: varchar('her_sli_secondary_cta_label', { length: 40 }).notNull(),
    secondaryCtaHref: varchar('her_sli_secondary_cta_href', { length: 500 }).notNull(),
    imageKey: text('her_sli_image_key'),
    ...timestamps('her_sli'),
  },
  (t) => [
    primaryKey({ name: 'her_sli_pkey', columns: [t.id] }),
    index('her_sli_position_idx').on(t.position),
  ],
);

/**
 * "Explore Our Product Lines" cards on the home. `position` orders the grid
 * (0 = first); only active ones are published. The section's title and text
 * live in site_sections ('home.product-lines').
 */
export const productLines = pgTable(
  'product_lines',
  {
    id: uuid('pro_lin_id').notNull().defaultRandom(),
    position: integer('pro_lin_position').notNull(),
    isActive: boolean('pro_lin_is_active').notNull().default(true),
    name: varchar('pro_lin_name', { length: 60 }).notNull(),
    href: varchar('pro_lin_href', { length: 500 }).notNull(),
    linkLabel: varchar('pro_lin_link_label', { length: 40 }).notNull(),
    imageKey: text('pro_lin_image_key'),
    ...timestamps('pro_lin'),
  },
  (t) => [
    primaryKey({ name: 'pro_lin_pkey', columns: [t.id] }),
    index('pro_lin_position_idx').on(t.position),
  ],
);

/** Product categories. The name is unique (case-insensitive). */
/** Groups of categories in the site's "Products" menu (Roses, Flowers, Fillers…), in `position` order. */
export const categorySections = pgTable(
  'category_sections',
  {
    id: uuid('cat_sec_id').notNull().defaultRandom(),
    name: varchar('cat_sec_name', { length: 60 }).notNull(),
    position: integer('cat_sec_position').notNull().default(0),
    ...timestamps('cat_sec'),
  },
  (t) => [
    primaryKey({ name: 'cat_sec_pkey', columns: [t.id] }),
    uniqueIndex('cat_sec_name_lower_idx').on(sql`lower(${t.name})`),
  ],
);

export const categories = pgTable(
  'categories',
  {
    id: uuid('cat_id').notNull().defaultRandom(),
    name: varchar('cat_name', { length: 60 }).notNull(),
    /** Inactive: not offered when assigning and the site doesn't show its name. */
    isActive: boolean('cat_is_active').notNull().default(true),
    /** Menu section; without one the category isn't in the site menu. Deleting the section leaves it without one. */
    sectionId: uuid('cat_cat_sec_id'),
    /** Order within its section (0 = first). */
    position: integer('cat_position').notNull().default(0),
    ...timestamps('cat'),
  },
  (t) => [
    primaryKey({ name: 'cat_pkey', columns: [t.id] }),
    uniqueIndex('cat_name_lower_idx').on(sql`lower(${t.name})`),
    foreignKey({ name: 'cat_cat_sec_id_fkey', columns: [t.sectionId], foreignColumns: [categorySections.id] })
      .onDelete('set null'),
    index('cat_cat_sec_id_idx').on(t.sectionId),
  ],
);

/**
 * Catalog products. Only active ones (with at least one photo) are published,
 * in the "Best Sellers" section of trebol-web, ordered by `position` (0 = first).
 */
export const products = pgTable(
  'products',
  {
    id: uuid('pro_id').notNull().defaultRandom(),
    position: integer('pro_position').notNull(),
    isActive: boolean('pro_is_active').notNull().default(false),
    /** Shown in the site's "Best Sellers" section (if also active). */
    isBestSeller: boolean('pro_is_best_seller').notNull().default(false),
    name: varchar('pro_name', { length: 120 }).notNull(),
    /** Public URL of the product (`freedom-rose`). Unique; generated from the name if not given. */
    slug: varchar('pro_slug', { length: 120 }).notNull(),
    /** Short phrase under the name on the product page. */
    subtitle: varchar('pro_subtitle', { length: 160 }),
    /** Short description. Plain text (up to 2000); paragraphs separated by a blank line. */
    description: text('pro_description'),
    /** Long description, plain text (up to 6000), shown below the details. */
    longDescription: text('pro_long_description'),
    /** Optional. A category can't be deleted while a product uses it. */
    categoryId: uuid('pro_cat_id'),
    ...timestamps('pro'),
  },
  (t) => [
    primaryKey({ name: 'pro_pkey', columns: [t.id] }),
    foreignKey({ name: 'pro_cat_id_fkey', columns: [t.categoryId], foreignColumns: [categories.id] })
      .onDelete('restrict'),
    index('pro_position_idx').on(t.position),
    index('pro_cat_id_idx').on(t.categoryId),
    uniqueIndex('pro_slug_idx').on(t.slug),
  ],
);

/** A product's photos, in order: the one at `position` 0 is the main one. */
export const productImages = pgTable(
  'product_images',
  {
    id: uuid('pro_ima_id').notNull().defaultRandom(),
    productId: uuid('pro_ima_pro_id').notNull(),
    position: integer('pro_ima_position').notNull(),
    imageKey: text('pro_ima_image_key').notNull(),
    createdAt: timestamp('pro_ima_created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: 'pro_ima_pkey', columns: [t.id] }),
    foreignKey({ name: 'pro_ima_pro_id_fkey', columns: [t.productId], foreignColumns: [products.id] })
      .onDelete('cascade'),
    index('pro_ima_pro_id_position_idx').on(t.productId, t.position),
  ],
);

/**
 * Product option catalogs (colors, stem lengths and box types).
 * Deactivating an option doesn't remove it from products that already have it; it can't
 * be deleted while any product uses it.
 */
export const colors = pgTable(
  'colors',
  {
    id: uuid('col_id').notNull().defaultRandom(),
    name: varchar('col_name', { length: 40 }).notNull(),
    /** `#RRGGBB`, uppercase. */
    hex: varchar('col_hex', { length: 7 }).notNull(),
    isActive: boolean('col_is_active').notNull().default(true),
    ...timestamps('col'),
  },
  (t) => [
    primaryKey({ name: 'col_pkey', columns: [t.id] }),
    uniqueIndex('col_name_lower_idx').on(sql`lower(${t.name})`),
  ],
);

/** Stem lengths. `label` is free text on purpose ("40 CM", "50-60 CM"). */
export const stemLengths = pgTable(
  'stem_lengths',
  {
    id: uuid('ste_len_id').notNull().defaultRandom(),
    label: varchar('ste_len_label', { length: 40 }).notNull(),
    /** Optional note, e.g. "16 inches". */
    detail: varchar('ste_len_detail', { length: 60 }),
    isActive: boolean('ste_len_is_active').notNull().default(true),
    ...timestamps('ste_len'),
  },
  (t) => [
    primaryKey({ name: 'ste_len_pkey', columns: [t.id] }),
    uniqueIndex('ste_len_label_lower_idx').on(sql`lower(${t.label})`),
  ],
);

/** Box types (e.g. "EB 90CM", detail "Eight box"). */
export const boxTypes = pgTable(
  'box_types',
  {
    id: uuid('box_typ_id').notNull().defaultRandom(),
    name: varchar('box_typ_name', { length: 40 }).notNull(),
    detail: varchar('box_typ_detail', { length: 60 }),
    isActive: boolean('box_typ_is_active').notNull().default(true),
    ...timestamps('box_typ'),
  },
  (t) => [
    primaryKey({ name: 'box_typ_pkey', columns: [t.id] }),
    uniqueIndex('box_typ_name_lower_idx').on(sql`lower(${t.name})`),
  ],
);

/** A product's colors, in order. */
export const productColors = pgTable(
  'product_colors',
  {
    productId: uuid('pro_col_pro_id').notNull(),
    colorId: uuid('pro_col_col_id').notNull(),
    position: integer('pro_col_position').notNull(),
  },
  (t) => [
    primaryKey({ name: 'pro_col_pkey', columns: [t.productId, t.colorId] }),
    foreignKey({ name: 'pro_col_pro_id_fkey', columns: [t.productId], foreignColumns: [products.id] })
      .onDelete('cascade'),
    foreignKey({ name: 'pro_col_col_id_fkey', columns: [t.colorId], foreignColumns: [colors.id] })
      .onDelete('restrict'),
    index('pro_col_col_id_idx').on(t.colorId),
  ],
);

/** A product's stem lengths, in order. */
export const productStemLengths = pgTable(
  'product_stem_lengths',
  {
    productId: uuid('pro_ste_len_pro_id').notNull(),
    stemLengthId: uuid('pro_ste_len_ste_len_id').notNull(),
    position: integer('pro_ste_len_position').notNull(),
  },
  (t) => [
    primaryKey({ name: 'pro_ste_len_pkey', columns: [t.productId, t.stemLengthId] }),
    foreignKey({
      name: 'pro_ste_len_pro_id_fkey',
      columns: [t.productId],
      foreignColumns: [products.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'pro_ste_len_ste_len_id_fkey',
      columns: [t.stemLengthId],
      foreignColumns: [stemLengths.id],
    }).onDelete('restrict'),
    index('pro_ste_len_ste_len_id_idx').on(t.stemLengthId),
  ],
);

/** A product's boxes: box type + stems per box (and per bunch, for flowers sold by the bunch), in order. */
export const productBoxes = pgTable(
  'product_boxes',
  {
    id: uuid('pro_box_id').notNull().defaultRandom(),
    productId: uuid('pro_box_pro_id').notNull(),
    boxTypeId: uuid('pro_box_box_typ_id').notNull(),
    stemsPerBox: integer('pro_box_stems_per_box').notNull(),
    stemsPerBunch: integer('pro_box_stems_per_bunch'),
    position: integer('pro_box_position').notNull(),
  },
  (t) => [
    primaryKey({ name: 'pro_box_pkey', columns: [t.id] }),
    foreignKey({ name: 'pro_box_pro_id_fkey', columns: [t.productId], foreignColumns: [products.id] })
      .onDelete('cascade'),
    foreignKey({
      name: 'pro_box_box_typ_id_fkey',
      columns: [t.boxTypeId],
      foreignColumns: [boxTypes.id],
    }).onDelete('restrict'),
    uniqueIndex('pro_box_pro_id_box_typ_id_stems_per_box_idx').on(
      t.productId,
      t.boxTypeId,
      t.stemsPerBox,
    ),
    index('pro_box_box_typ_id_idx').on(t.boxTypeId),
  ],
);

/** A product's specifications: label → value rows, in order (e.g. "Vase Life" → "up to 15 days"). */
export const productSpecs = pgTable(
  'product_specs',
  {
    id: uuid('pro_spe_id').notNull().defaultRandom(),
    productId: uuid('pro_spe_pro_id').notNull(),
    label: varchar('pro_spe_label', { length: 60 }).notNull(),
    value: varchar('pro_spe_value', { length: 120 }).notNull(),
    position: integer('pro_spe_position').notNull(),
  },
  (t) => [
    primaryKey({ name: 'pro_spe_pkey', columns: [t.id] }),
    foreignKey({ name: 'pro_spe_pro_id_fkey', columns: [t.productId], foreignColumns: [products.id] })
      .onDelete('cascade'),
    index('pro_spe_pro_id_position_idx').on(t.productId, t.position),
  ],
);

/**
 * Quote requests from the trebol-web "Get Your Quote" form.
 * `country` is ISO 3166-1 alpha-2 and `phone` is in E.164 format (validated by the API).
 */
export const quoteRequests = pgTable(
  'quote_requests',
  {
    id: uuid('quo_req_id').notNull().defaultRandom(),
    /**
     * Readable sequential number (TR-00001), unique and generated by Postgres (identity): two
     * simultaneous submissions never clash. A single series for quotes and contact messages.
     */
    number: integer('quo_req_number')
      .generatedAlwaysAsIdentity()
      .notNull()
      .unique('quo_req_number_key'),
    firstName: varchar('quo_req_first_name', { length: 80 }).notNull(),
    lastName: varchar('quo_req_last_name', { length: 80 }).notNull(),
    company: varchar('quo_req_company', { length: 120 }),
    email: varchar('quo_req_email', { length: 254 }).notNull(), // always lowercase
    country: varchar('quo_req_country', { length: 2 }).notNull(),
    phone: varchar('quo_req_phone', { length: 16 }).notNull(),
    importsFromEcuador: boolean('quo_req_imports_from_ecuador').notNull(),
    message: text('quo_req_message'),
    /** 'quote' (with products) | 'contact' (no products), see QUOTE_REQUEST_TYPES. */
    type: varchar('quo_req_type', { length: 20 })
      .$type<'quote' | 'contact'>()
      .notNull()
      .default('quote'),
    /** 'new' | 'in_progress' | 'closed' (see QUOTE_REQUEST_STATUSES). */
    status: varchar('quo_req_status', { length: 20 })
      .$type<'new' | 'in_progress' | 'closed'>()
      .notNull()
      .default('new'),
    ...timestamps('quo_req'),
  },
  (t) => [
    primaryKey({ name: 'quo_req_pkey', columns: [t.id] }),
    check('quo_req_status_check', sql`${t.status} in ('new', 'in_progress', 'closed')`),
    check('quo_req_type_check', sql`${t.type} in ('quote', 'contact')`),
    index('quo_req_created_at_idx').on(t.createdAt),
    index('quo_req_status_created_at_idx').on(t.status, t.createdAt),
    index('quo_req_type_created_at_idx').on(t.type, t.createdAt),
  ],
);

/**
 * A request's products, in order. Stores name, slug and category as they were
 * when submitted: if the product is renamed or deleted, the request still reads the same.
 */
export const quoteRequestItems = pgTable(
  'quote_request_items',
  {
    quoteRequestId: uuid('quo_req_ite_quo_req_id').notNull(),
    position: integer('quo_req_ite_position').notNull(),
    /** Null if the product was deleted later. */
    productId: uuid('quo_req_ite_pro_id'),
    productName: varchar('quo_req_ite_product_name', { length: 120 }).notNull(),
    productSlug: varchar('quo_req_ite_product_slug', { length: 120 }).notNull(),
    categoryName: varchar('quo_req_ite_category_name', { length: 60 }),
  },
  (t) => [
    primaryKey({ name: 'quo_req_ite_pkey', columns: [t.quoteRequestId, t.position] }),
    foreignKey({
      name: 'quo_req_ite_quo_req_id_fkey',
      columns: [t.quoteRequestId],
      foreignColumns: [quoteRequests.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'quo_req_ite_pro_id_fkey',
      columns: [t.productId],
      foreignColumns: [products.id],
    }).onDelete('set null'),
    index('quo_req_ite_pro_id_idx').on(t.productId),
  ],
);
