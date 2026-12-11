import {
  boolean,
  check,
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

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/** Usuarios del sistema, con sus datos de perfil. */
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).notNull().unique(), // siempre en minúsculas
  passwordHash: text('password_hash').notNull(),
  firstName: varchar('first_name', { length: 100 }).notNull(),
  lastName: varchar('last_name', { length: 100 }).notNull(),
  phone: varchar('phone', { length: 30 }),
  avatarUrl: text('avatar_url'),
  isActive: boolean('is_active').notNull().default(true),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  ...timestamps,
});

/** Roles (perfiles). `isSystem` marca los que no se pueden borrar, como SUPER_ADMIN. */
export const roles = pgTable('roles', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: varchar('code', { length: 50 }).notNull().unique(),
  name: varchar('name', { length: 100 }).notNull(),
  description: text('description'),
  isSystem: boolean('is_system').notNull().default(false),
  ...timestamps,
});

/** Catálogo de permisos. Se sincroniza desde el código con el seed (permission-catalog.ts). */
export const permissions = pgTable('permissions', {
  code: varchar('code', { length: 100 }).primaryKey(), // p. ej. "users.create"
  module: varchar('module', { length: 50 }).notNull(),
  description: text('description').notNull(),
});

export const userRoles = pgTable(
  'user_roles',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    assignedAt: timestamp('assigned_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.roleId] }),
    index('user_roles_role_id_idx').on(t.roleId),
  ],
);

export const rolePermissions = pgTable(
  'role_permissions',
  {
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    permissionCode: varchar('permission_code', { length: 100 })
      .notNull()
      .references(() => permissions.code, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
  },
  (t) => [
    primaryKey({ columns: [t.roleId, t.permissionCode] }),
    index('role_permissions_permission_code_idx').on(t.permissionCode),
  ],
);

/** Refresh tokens de @nestjs/authentication (guardados como SHA-256, nunca en claro). */
export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: varchar('id', { length: 128 }).primaryKey(),
    familyId: varchar('family_id', { length: 128 }).notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    familyExpiresAt: timestamp('family_expires_at', {
      withTimezone: true,
    }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    claims: jsonb('claims').$type<Record<string, unknown>>(),
  },
  (t) => [
    index('refresh_tokens_user_id_idx').on(t.userId),
    index('refresh_tokens_family_id_idx').on(t.familyId),
    index('refresh_tokens_family_expires_at_idx').on(t.familyExpiresAt),
  ],
);

/**
 * Contenido editable del sitio web, una fila por sección (p. ej. 'home.hero').
 * El dominio de cada sección valida la forma del JSON antes de guardarlo.
 */
export const siteSections = pgTable('site_sections', {
  key: varchar('key', { length: 100 }).primaryKey(),
  content: jsonb('content').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/** Familias de refresh tokens revocadas (logout, robo detectado, usuario desactivado). */
export const revokedTokenFamilies = pgTable('revoked_token_families', {
  familyId: varchar('family_id', { length: 128 }).primaryKey(),
  revokedAt: timestamp('revoked_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * Slides del hero (carrusel) del home de trebol-web. `position` ordena el carrusel
 * (0 = primero); solo los activos se publican. `imageKey` es la clave en el disco de media.
 */
export const heroSlides = pgTable(
  'hero_slides',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    position: integer('position').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    title: varchar('title', { length: 120 }).notNull(),
    text: varchar('text', { length: 400 }).notNull(),
    primaryCtaLabel: varchar('primary_cta_label', { length: 40 }).notNull(),
    primaryCtaHref: varchar('primary_cta_href', { length: 500 }).notNull(),
    secondaryCtaLabel: varchar('secondary_cta_label', { length: 40 }).notNull(),
    secondaryCtaHref: varchar('secondary_cta_href', { length: 500 }).notNull(),
    imageKey: text('image_key'),
    ...timestamps,
  },
  (t) => [index('hero_slides_position_idx').on(t.position)],
);

/**
 * Tarjetas de "Explore Our Product Lines" del home. `position` ordena la grilla
 * (0 = primera); solo las activas se publican. El título y texto de la sección
 * viven en site_sections ('home.product-lines').
 */
export const productLines = pgTable(
  'product_lines',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    position: integer('position').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    name: varchar('name', { length: 60 }).notNull(),
    href: varchar('href', { length: 500 }).notNull(),
    linkLabel: varchar('link_label', { length: 40 }).notNull(),
    imageKey: text('image_key'),
    ...timestamps,
  },
  (t) => [index('product_lines_position_idx').on(t.position)],
);

/**
 * Productos del catálogo. Solo los activos (y con al menos una foto) se publican,
 * en la sección "Best Sellers" de trebol-web, ordenados por `position` (0 = primero).
 */
/** Categorías de productos. El nombre no se repite (sin distinguir mayúsculas). */
export const categories = pgTable(
  'categories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 60 }).notNull(),
    /** Desactivada: no se ofrece al asignar y el sitio no muestra su nombre. */
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (t) => [uniqueIndex('categories_name_lower_idx').on(sql`lower(${t.name})`)],
);

export const products = pgTable(
  'products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    position: integer('position').notNull(),
    isActive: boolean('is_active').notNull().default(false),
    /** Sale en la sección "Best Sellers" del sitio (si además está activo). */
    isBestSeller: boolean('is_best_seller').notNull().default(false),
    name: varchar('name', { length: 120 }).notNull(),
    /** URL pública del producto (`freedom-rose`). Único; se genera del nombre si no se indica. */
    slug: varchar('slug', { length: 120 }).notNull(),
    /** Frase corta bajo el nombre en la página del producto. */
    subtitle: varchar('subtitle', { length: 160 }),
    /** Texto plano (hasta 2000); párrafos separados por una línea en blanco. */
    description: text('description'),
    /** Opcional. No se puede borrar una categoría mientras un producto la use. */
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'restrict' }),
    ...timestamps,
  },
  (t) => [
    index('products_position_idx').on(t.position),
    index('products_category_idx').on(t.categoryId),
    uniqueIndex('products_slug_idx').on(t.slug),
  ],
);

/** Fotos de un producto, en orden: la de `position` 0 es la principal. */
export const productImages = pgTable(
  'product_images',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    imageKey: text('image_key').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('product_images_product_position_idx').on(t.productId, t.position)],
);

/**
 * Catálogos de opciones de producto (colores, largos de tallo y tipos de caja).
 * Desactivar una opción no la quita de los productos que ya la tienen; no se puede
 * borrar mientras algún producto la use.
 */
export const colors = pgTable(
  'colors',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 40 }).notNull(),
    /** `#RRGGBB`, en mayúsculas. */
    hex: varchar('hex', { length: 7 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (t) => [uniqueIndex('colors_name_lower_idx').on(sql`lower(${t.name})`)],
);

/** Largos de tallo. `label` es texto libre a propósito ("40 CM", "50-60 CM"). */
export const stemLengths = pgTable(
  'stem_lengths',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    label: varchar('label', { length: 40 }).notNull(),
    /** Aclaración opcional, p. ej. "16 inches". */
    detail: varchar('detail', { length: 60 }),
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (t) => [uniqueIndex('stem_lengths_label_lower_idx').on(sql`lower(${t.label})`)],
);

/** Tipos de caja (p. ej. "EB 90CM", detalle "Eight box"). */
export const boxTypes = pgTable(
  'box_types',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 40 }).notNull(),
    detail: varchar('detail', { length: 60 }),
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (t) => [uniqueIndex('box_types_name_lower_idx').on(sql`lower(${t.name})`)],
);

/** Colores de un producto, en orden. */
export const productColors = pgTable(
  'product_colors',
  {
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    colorId: uuid('color_id')
      .notNull()
      .references(() => colors.id, { onDelete: 'restrict' }),
    position: integer('position').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.colorId] }),
    index('product_colors_color_idx').on(t.colorId),
  ],
);

/** Largos de tallo de un producto, en orden. */
export const productStemLengths = pgTable(
  'product_stem_lengths',
  {
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    stemLengthId: uuid('stem_length_id')
      .notNull()
      .references(() => stemLengths.id, { onDelete: 'restrict' }),
    position: integer('position').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.stemLengthId] }),
    index('product_stem_lengths_stem_length_idx').on(t.stemLengthId),
  ],
);

/** Cajas de un producto: tipo de caja + tallos por caja, en orden. */
export const productBoxes = pgTable(
  'product_boxes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    boxTypeId: uuid('box_type_id')
      .notNull()
      .references(() => boxTypes.id, { onDelete: 'restrict' }),
    stemsPerBox: integer('stems_per_box').notNull(),
    position: integer('position').notNull(),
  },
  (t) => [
    uniqueIndex('product_boxes_product_box_stems_idx').on(t.productId, t.boxTypeId, t.stemsPerBox),
    index('product_boxes_box_type_idx').on(t.boxTypeId),
  ],
);

/** Ficha técnica de un producto: filas etiqueta → valor, en orden (p. ej. "Vase Life" → "up to 15 days"). */
export const productSpecs = pgTable(
  'product_specs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    label: varchar('label', { length: 60 }).notNull(),
    value: varchar('value', { length: 120 }).notNull(),
    position: integer('position').notNull(),
  },
  (t) => [index('product_specs_product_position_idx').on(t.productId, t.position)],
);


/**
 * Solicitudes de cotización del formulario "Get Your Quote" de trebol-web.
 * `country` es ISO 3166-1 alfa-2 y `phone` está en formato E.164 (los valida la API).
 */
export const quoteRequests = pgTable(
  'quote_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /**
     * Número correlativo legible (TR-00001), único y generado por Postgres (identity): dos envíos
     * simultáneos nunca chocan. Una sola serie para cotizaciones y mensajes de contacto.
     */
    number: integer('number').generatedAlwaysAsIdentity().notNull().unique(),
    firstName: varchar('first_name', { length: 80 }).notNull(),
    lastName: varchar('last_name', { length: 80 }).notNull(),
    company: varchar('company', { length: 120 }),
    email: varchar('email', { length: 254 }).notNull(), // siempre en minúsculas
    country: varchar('country', { length: 2 }).notNull(),
    phone: varchar('phone', { length: 16 }).notNull(),
    importsFromEcuador: boolean('imports_from_ecuador').notNull(),
    message: text('message'),
    /** 'quote' (con productos) | 'contact' (sin productos), ver QUOTE_REQUEST_TYPES. */
    type: varchar('type', { length: 20 }).$type<'quote' | 'contact'>().notNull().default('quote'),
    /** 'new' | 'in_progress' | 'closed' (ver QUOTE_REQUEST_STATUSES). */
    status: varchar('status', { length: 20 })
      .$type<'new' | 'in_progress' | 'closed'>()
      .notNull()
      .default('new'),
    ...timestamps,
  },
  (t) => [
    check('quote_requests_status_check', sql`${t.status} in ('new', 'in_progress', 'closed')`),
    check('quote_requests_type_check', sql`${t.type} in ('quote', 'contact')`),
    index('quote_requests_created_at_idx').on(t.createdAt),
    index('quote_requests_status_created_at_idx').on(t.status, t.createdAt),
    index('quote_requests_type_created_at_idx').on(t.type, t.createdAt),
  ],
);

/**
 * Productos de una solicitud, en orden. Guarda nombre, slug y categoría tal como
 * estaban al enviarla: si el producto se renombra o se borra, la solicitud se sigue leyendo igual.
 */
export const quoteRequestItems = pgTable(
  'quote_request_items',
  {
    quoteRequestId: uuid('quote_request_id')
      .notNull()
      .references(() => quoteRequests.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    /** Null si el producto se borró después. */
    productId: uuid('product_id').references(() => products.id, { onDelete: 'set null' }),
    productName: varchar('product_name', { length: 120 }).notNull(),
    productSlug: varchar('product_slug', { length: 120 }).notNull(),
    categoryName: varchar('category_name', { length: 60 }),
  },
  (t) => [
    primaryKey({ columns: [t.quoteRequestId, t.position] }),
    index('quote_request_items_product_idx').on(t.productId),
  ],
);
