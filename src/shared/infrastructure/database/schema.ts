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
 * Convención (docs/database-naming.md): columnas `<prefijo>_<columna>`, con el prefijo = 3 primeras
 * letras de cada palabra de la tabla. Restricciones e índices con nombre explícito:
 * PK `<prefijo>_pkey`, FK `<columna>_fkey`, UNIQUE `<columna>_key`, CHECK `<columna>_check`,
 * índices `<columnas>_idx`. Por eso las PK y FK se declaran abajo, en la lista de cada tabla.
 */

/** `created_at` / `updated_at` con el prefijo de la tabla. */
const timestamps = (prefix: string) => ({
  createdAt: timestamp(`${prefix}_created_at`, { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp(`${prefix}_updated_at`, { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/** Usuarios del sistema, con sus datos de perfil. */
export const users = pgTable(
  'users',
  {
    id: uuid('use_id').notNull().defaultRandom(),
    email: varchar('use_email', { length: 255 }).notNull().unique('use_email_key'), // siempre en minúsculas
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

/** Roles (perfiles). `isSystem` marca los que no se pueden borrar, como SUPER_ADMIN. */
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

/** Catálogo de permisos. Se sincroniza desde el código con el seed (permission-catalog.ts). */
export const permissions = pgTable(
  'permissions',
  {
    code: varchar('per_code', { length: 100 }).notNull(), // p. ej. "users.create"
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

/** Refresh tokens de @nestjs/authentication (guardados como SHA-256, nunca en claro). */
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
 * Sesiones del admin (@nestjs/authentication): la cookie HttpOnly `__Host-sid` lleva un token
 * aleatorio y aquí solo se guarda su SHA-256 (`ses_id`). Borrar las filas de un usuario lo saca
 * de todos sus dispositivos.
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
    /** Navegador e IP del inicio de sesión. */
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
 * Contenido editable del sitio web, una fila por sección (p. ej. 'home.hero').
 * El dominio de cada sección valida la forma del JSON antes de guardarlo.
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

/** Familias de refresh tokens revocadas (logout, robo detectado, usuario desactivado). */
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
 * Slides del hero (carrusel) del home de trebol-web. `position` ordena el carrusel
 * (0 = primero); solo los activos se publican. `imageKey` es la clave en el disco de media.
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
 * Tarjetas de "Explore Our Product Lines" del home. `position` ordena la grilla
 * (0 = primera); solo las activas se publican. El título y texto de la sección
 * viven en site_sections ('home.product-lines').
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

/** Categorías de productos. El nombre no se repite (sin distinguir mayúsculas). */
export const categories = pgTable(
  'categories',
  {
    id: uuid('cat_id').notNull().defaultRandom(),
    name: varchar('cat_name', { length: 60 }).notNull(),
    /** Desactivada: no se ofrece al asignar y el sitio no muestra su nombre. */
    isActive: boolean('cat_is_active').notNull().default(true),
    ...timestamps('cat'),
  },
  (t) => [
    primaryKey({ name: 'cat_pkey', columns: [t.id] }),
    uniqueIndex('cat_name_lower_idx').on(sql`lower(${t.name})`),
  ],
);

/**
 * Productos del catálogo. Solo los activos (y con al menos una foto) se publican,
 * en la sección "Best Sellers" de trebol-web, ordenados por `position` (0 = primero).
 */
export const products = pgTable(
  'products',
  {
    id: uuid('pro_id').notNull().defaultRandom(),
    position: integer('pro_position').notNull(),
    isActive: boolean('pro_is_active').notNull().default(false),
    /** Sale en la sección "Best Sellers" del sitio (si además está activo). */
    isBestSeller: boolean('pro_is_best_seller').notNull().default(false),
    name: varchar('pro_name', { length: 120 }).notNull(),
    /** URL pública del producto (`freedom-rose`). Único; se genera del nombre si no se indica. */
    slug: varchar('pro_slug', { length: 120 }).notNull(),
    /** Frase corta bajo el nombre en la página del producto. */
    subtitle: varchar('pro_subtitle', { length: 160 }),
    /** Texto plano (hasta 2000); párrafos separados por una línea en blanco. */
    description: text('pro_description'),
    /** Opcional. No se puede borrar una categoría mientras un producto la use. */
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

/** Fotos de un producto, en orden: la de `position` 0 es la principal. */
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
 * Catálogos de opciones de producto (colores, largos de tallo y tipos de caja).
 * Desactivar una opción no la quita de los productos que ya la tienen; no se puede
 * borrar mientras algún producto la use.
 */
export const colors = pgTable(
  'colors',
  {
    id: uuid('col_id').notNull().defaultRandom(),
    name: varchar('col_name', { length: 40 }).notNull(),
    /** `#RRGGBB`, en mayúsculas. */
    hex: varchar('col_hex', { length: 7 }).notNull(),
    isActive: boolean('col_is_active').notNull().default(true),
    ...timestamps('col'),
  },
  (t) => [
    primaryKey({ name: 'col_pkey', columns: [t.id] }),
    uniqueIndex('col_name_lower_idx').on(sql`lower(${t.name})`),
  ],
);

/** Largos de tallo. `label` es texto libre a propósito ("40 CM", "50-60 CM"). */
export const stemLengths = pgTable(
  'stem_lengths',
  {
    id: uuid('ste_len_id').notNull().defaultRandom(),
    label: varchar('ste_len_label', { length: 40 }).notNull(),
    /** Aclaración opcional, p. ej. "16 inches". */
    detail: varchar('ste_len_detail', { length: 60 }),
    isActive: boolean('ste_len_is_active').notNull().default(true),
    ...timestamps('ste_len'),
  },
  (t) => [
    primaryKey({ name: 'ste_len_pkey', columns: [t.id] }),
    uniqueIndex('ste_len_label_lower_idx').on(sql`lower(${t.label})`),
  ],
);

/** Tipos de caja (p. ej. "EB 90CM", detalle "Eight box"). */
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

/** Colores de un producto, en orden. */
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

/** Largos de tallo de un producto, en orden. */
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

/** Cajas de un producto: tipo de caja + tallos por caja, en orden. */
export const productBoxes = pgTable(
  'product_boxes',
  {
    id: uuid('pro_box_id').notNull().defaultRandom(),
    productId: uuid('pro_box_pro_id').notNull(),
    boxTypeId: uuid('pro_box_box_typ_id').notNull(),
    stemsPerBox: integer('pro_box_stems_per_box').notNull(),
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

/** Ficha técnica de un producto: filas etiqueta → valor, en orden (p. ej. "Vase Life" → "up to 15 days"). */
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
 * Solicitudes de cotización del formulario "Get Your Quote" de trebol-web.
 * `country` es ISO 3166-1 alfa-2 y `phone` está en formato E.164 (los valida la API).
 */
export const quoteRequests = pgTable(
  'quote_requests',
  {
    id: uuid('quo_req_id').notNull().defaultRandom(),
    /**
     * Número correlativo legible (TR-00001), único y generado por Postgres (identity): dos envíos
     * simultáneos nunca chocan. Una sola serie para cotizaciones y mensajes de contacto.
     */
    number: integer('quo_req_number')
      .generatedAlwaysAsIdentity()
      .notNull()
      .unique('quo_req_number_key'),
    firstName: varchar('quo_req_first_name', { length: 80 }).notNull(),
    lastName: varchar('quo_req_last_name', { length: 80 }).notNull(),
    company: varchar('quo_req_company', { length: 120 }),
    email: varchar('quo_req_email', { length: 254 }).notNull(), // siempre en minúsculas
    country: varchar('quo_req_country', { length: 2 }).notNull(),
    phone: varchar('quo_req_phone', { length: 16 }).notNull(),
    importsFromEcuador: boolean('quo_req_imports_from_ecuador').notNull(),
    message: text('quo_req_message'),
    /** 'quote' (con productos) | 'contact' (sin productos), ver QUOTE_REQUEST_TYPES. */
    type: varchar('quo_req_type', { length: 20 })
      .$type<'quote' | 'contact'>()
      .notNull()
      .default('quote'),
    /** 'new' | 'in_progress' | 'closed' (ver QUOTE_REQUEST_STATUSES). */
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
 * Productos de una solicitud, en orden. Guarda nombre, slug y categoría tal como
 * estaban al enviarla: si el producto se renombra o se borra, la solicitud se sigue leyendo igual.
 */
export const quoteRequestItems = pgTable(
  'quote_request_items',
  {
    quoteRequestId: uuid('quo_req_ite_quo_req_id').notNull(),
    position: integer('quo_req_ite_position').notNull(),
    /** Null si el producto se borró después. */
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
