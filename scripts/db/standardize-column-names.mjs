/**
 * Migración única: renombra columnas, restricciones e índices a la convención
 * <prefijo>_<columna> (ver docs/database-naming.md). Una sola transacción: si algo falla, no cambia nada.
 * Es idempotente: solo renombra las columnas que todavía tienen el nombre viejo.
 *
 *   node scripts/db/standardize-column-names.mjs            # aplica
 *   node scripts/db/standardize-column-names.mjs --revert   # vuelve a los nombres viejos
 *
 * Después de aplicar, `npm run db:push` debe responder "No changes detected".
 */
import pg from 'pg';

const RENAMES = {
  users: {
    id: 'use_id',
    email: 'use_email',
    password_hash: 'use_password_hash',
    first_name: 'use_first_name',
    last_name: 'use_last_name',
    phone: 'use_phone',
    avatar_url: 'use_avatar_url',
    is_active: 'use_is_active',
    last_login_at: 'use_last_login_at',
    created_at: 'use_created_at',
    updated_at: 'use_updated_at',
  },
  roles: {
    id: 'rol_id',
    code: 'rol_code',
    name: 'rol_name',
    description: 'rol_description',
    is_system: 'rol_is_system',
    created_at: 'rol_created_at',
    updated_at: 'rol_updated_at',
  },
  permissions: {
    code: 'per_code',
    module: 'per_module',
    description: 'per_description',
  },
  user_roles: {
    user_id: 'use_rol_use_id',
    role_id: 'use_rol_rol_id',
    assigned_at: 'use_rol_assigned_at',
  },
  role_permissions: {
    role_id: 'rol_per_rol_id',
    permission_code: 'rol_per_per_code',
  },
  refresh_tokens: {
    id: 'ref_tok_id',
    family_id: 'ref_tok_family_id',
    user_id: 'ref_tok_use_id',
    created_at: 'ref_tok_created_at',
    expires_at: 'ref_tok_expires_at',
    family_expires_at: 'ref_tok_family_expires_at',
    used_at: 'ref_tok_used_at',
    claims: 'ref_tok_claims',
  },
  site_sections: {
    key: 'sit_sec_key',
    content: 'sit_sec_content',
    updated_at: 'sit_sec_updated_at',
  },
  revoked_token_families: {
    family_id: 'rev_tok_fam_family_id',
    revoked_at: 'rev_tok_fam_revoked_at',
  },
  hero_slides: {
    id: 'her_sli_id',
    position: 'her_sli_position',
    is_active: 'her_sli_is_active',
    title: 'her_sli_title',
    text: 'her_sli_text',
    primary_cta_label: 'her_sli_primary_cta_label',
    primary_cta_href: 'her_sli_primary_cta_href',
    secondary_cta_label: 'her_sli_secondary_cta_label',
    secondary_cta_href: 'her_sli_secondary_cta_href',
    image_key: 'her_sli_image_key',
    created_at: 'her_sli_created_at',
    updated_at: 'her_sli_updated_at',
  },
  product_lines: {
    id: 'pro_lin_id',
    position: 'pro_lin_position',
    is_active: 'pro_lin_is_active',
    name: 'pro_lin_name',
    href: 'pro_lin_href',
    link_label: 'pro_lin_link_label',
    image_key: 'pro_lin_image_key',
    created_at: 'pro_lin_created_at',
    updated_at: 'pro_lin_updated_at',
  },
  categories: {
    id: 'cat_id',
    name: 'cat_name',
    is_active: 'cat_is_active',
    created_at: 'cat_created_at',
    updated_at: 'cat_updated_at',
  },
  products: {
    id: 'pro_id',
    position: 'pro_position',
    is_active: 'pro_is_active',
    is_best_seller: 'pro_is_best_seller',
    name: 'pro_name',
    slug: 'pro_slug',
    subtitle: 'pro_subtitle',
    description: 'pro_description',
    category_id: 'pro_cat_id',
    created_at: 'pro_created_at',
    updated_at: 'pro_updated_at',
  },
  product_images: {
    id: 'pro_ima_id',
    product_id: 'pro_ima_pro_id',
    position: 'pro_ima_position',
    image_key: 'pro_ima_image_key',
    created_at: 'pro_ima_created_at',
  },
  colors: {
    id: 'col_id',
    name: 'col_name',
    hex: 'col_hex',
    is_active: 'col_is_active',
    created_at: 'col_created_at',
    updated_at: 'col_updated_at',
  },
  stem_lengths: {
    id: 'ste_len_id',
    label: 'ste_len_label',
    detail: 'ste_len_detail',
    is_active: 'ste_len_is_active',
    created_at: 'ste_len_created_at',
    updated_at: 'ste_len_updated_at',
  },
  box_types: {
    id: 'box_typ_id',
    name: 'box_typ_name',
    detail: 'box_typ_detail',
    is_active: 'box_typ_is_active',
    created_at: 'box_typ_created_at',
    updated_at: 'box_typ_updated_at',
  },
  product_colors: {
    product_id: 'pro_col_pro_id',
    color_id: 'pro_col_col_id',
    position: 'pro_col_position',
  },
  product_stem_lengths: {
    product_id: 'pro_ste_len_pro_id',
    stem_length_id: 'pro_ste_len_ste_len_id',
    position: 'pro_ste_len_position',
  },
  product_boxes: {
    id: 'pro_box_id',
    product_id: 'pro_box_pro_id',
    box_type_id: 'pro_box_box_typ_id',
    stems_per_box: 'pro_box_stems_per_box',
    position: 'pro_box_position',
  },
  product_specs: {
    id: 'pro_spe_id',
    product_id: 'pro_spe_pro_id',
    label: 'pro_spe_label',
    value: 'pro_spe_value',
    position: 'pro_spe_position',
  },
  quote_requests: {
    id: 'quo_req_id',
    number: 'quo_req_number',
    first_name: 'quo_req_first_name',
    last_name: 'quo_req_last_name',
    company: 'quo_req_company',
    email: 'quo_req_email',
    country: 'quo_req_country',
    phone: 'quo_req_phone',
    imports_from_ecuador: 'quo_req_imports_from_ecuador',
    message: 'quo_req_message',
    type: 'quo_req_type',
    status: 'quo_req_status',
    created_at: 'quo_req_created_at',
    updated_at: 'quo_req_updated_at',
  },
  quote_request_items: {
    quote_request_id: 'quo_req_ite_quo_req_id',
    position: 'quo_req_ite_position',
    product_id: 'quo_req_ite_pro_id',
    product_name: 'quo_req_ite_product_name',
    product_slug: 'quo_req_ite_product_slug',
    category_name: 'quo_req_ite_category_name',
  },
};

/** Restricciones: tabla → { nombre viejo: nombre nuevo }. Renombrar una PK/UNIQUE renombra su índice. */
const CONSTRAINTS = {
  users: { users_pkey: 'use_pkey', users_email_key: 'use_email_key' },
  roles: { roles_pkey: 'rol_pkey', roles_code_key: 'rol_code_key' },
  permissions: { permissions_pkey: 'per_pkey' },
  user_roles: {
    user_roles_pkey: 'use_rol_pkey',
    user_roles_user_id_users_id_fkey: 'use_rol_use_id_fkey',
    user_roles_role_id_roles_id_fkey: 'use_rol_rol_id_fkey',
  },
  role_permissions: {
    role_permissions_pkey: 'rol_per_pkey',
    role_permissions_role_id_roles_id_fkey: 'rol_per_rol_id_fkey',
    role_permissions_permission_code_permissions_code_fkey: 'rol_per_per_code_fkey',
  },
  refresh_tokens: {
    refresh_tokens_pkey: 'ref_tok_pkey',
    refresh_tokens_user_id_users_id_fkey: 'ref_tok_use_id_fkey',
  },
  site_sections: { site_sections_pkey: 'sit_sec_pkey' },
  revoked_token_families: { revoked_token_families_pkey: 'rev_tok_fam_pkey' },
  hero_slides: { hero_slides_pkey: 'her_sli_pkey' },
  product_lines: { product_lines_pkey: 'pro_lin_pkey' },
  categories: { categories_pkey: 'cat_pkey' },
  products: {
    products_pkey: 'pro_pkey',
    products_category_id_categories_id_fkey: 'pro_cat_id_fkey',
  },
  product_images: {
    product_images_pkey: 'pro_ima_pkey',
    product_images_product_id_products_id_fkey: 'pro_ima_pro_id_fkey',
  },
  colors: { colors_pkey: 'col_pkey' },
  stem_lengths: { stem_lengths_pkey: 'ste_len_pkey' },
  box_types: { box_types_pkey: 'box_typ_pkey' },
  product_colors: {
    product_colors_pkey: 'pro_col_pkey',
    product_colors_product_id_products_id_fkey: 'pro_col_pro_id_fkey',
    product_colors_color_id_colors_id_fkey: 'pro_col_col_id_fkey',
  },
  product_stem_lengths: {
    product_stem_lengths_pkey: 'pro_ste_len_pkey',
    product_stem_lengths_product_id_products_id_fkey: 'pro_ste_len_pro_id_fkey',
    product_stem_lengths_stem_length_id_stem_lengths_id_fkey: 'pro_ste_len_ste_len_id_fkey',
  },
  product_boxes: {
    product_boxes_pkey: 'pro_box_pkey',
    product_boxes_product_id_products_id_fkey: 'pro_box_pro_id_fkey',
    product_boxes_box_type_id_box_types_id_fkey: 'pro_box_box_typ_id_fkey',
  },
  product_specs: {
    product_specs_pkey: 'pro_spe_pkey',
    product_specs_product_id_products_id_fkey: 'pro_spe_pro_id_fkey',
  },
  quote_requests: {
    quote_requests_pkey: 'quo_req_pkey',
    quote_requests_number_key: 'quo_req_number_key',
    quote_requests_status_check: 'quo_req_status_check',
    quote_requests_type_check: 'quo_req_type_check',
  },
  quote_request_items: {
    quote_request_items_pkey: 'quo_req_ite_pkey',
    quote_request_items_quote_request_id_quote_requests_id_fkey: 'quo_req_ite_quo_req_id_fkey',
    quote_request_items_product_id_products_id_fkey: 'quo_req_ite_pro_id_fkey',
  },
};

/** Índices que no pertenecen a una restricción. */
const INDEXES = {
  user_roles_role_id_idx: 'use_rol_rol_id_idx',
  role_permissions_permission_code_idx: 'rol_per_per_code_idx',
  refresh_tokens_user_id_idx: 'ref_tok_use_id_idx',
  refresh_tokens_family_id_idx: 'ref_tok_family_id_idx',
  refresh_tokens_family_expires_at_idx: 'ref_tok_family_expires_at_idx',
  hero_slides_position_idx: 'her_sli_position_idx',
  product_lines_position_idx: 'pro_lin_position_idx',
  categories_name_lower_idx: 'cat_name_lower_idx',
  products_position_idx: 'pro_position_idx',
  products_category_idx: 'pro_cat_id_idx',
  products_slug_idx: 'pro_slug_idx',
  product_images_product_position_idx: 'pro_ima_pro_id_position_idx',
  colors_name_lower_idx: 'col_name_lower_idx',
  stem_lengths_label_lower_idx: 'ste_len_label_lower_idx',
  box_types_name_lower_idx: 'box_typ_name_lower_idx',
  product_colors_color_idx: 'pro_col_col_id_idx',
  product_stem_lengths_stem_length_idx: 'pro_ste_len_ste_len_id_idx',
  product_boxes_product_box_stems_idx: 'pro_box_pro_id_box_typ_id_stems_per_box_idx',
  product_boxes_box_type_idx: 'pro_box_box_typ_id_idx',
  product_specs_product_position_idx: 'pro_spe_pro_id_position_idx',
  quote_requests_created_at_idx: 'quo_req_created_at_idx',
  quote_requests_status_created_at_idx: 'quo_req_status_created_at_idx',
  quote_requests_type_created_at_idx: 'quo_req_type_created_at_idx',
  quote_request_items_product_idx: 'quo_req_ite_pro_id_idx',
};

/** Postgres no renombra la secuencia de una columna identity al renombrar la columna. */
const SEQUENCES = { quote_requests_number_seq: 'quote_requests_quo_req_number_seq' };

const revert = process.argv.includes('--revert');
process.loadEnvFile('.env');
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const q = (name) => `"${name.replaceAll('"', '""')}"`;

try {
  await client.query('begin');
  const { rows } = await client.query(
    `select table_name, column_name from information_schema.columns where table_schema = 'public'`,
  );
  const existing = new Set(rows.map((r) => `${r.table_name}.${r.column_name}`));
  let renamed = 0;
  for (const [table, columns] of Object.entries(RENAMES)) {
    for (const [oldName, newName] of Object.entries(columns)) {
      const [from, to] = revert ? [newName, oldName] : [oldName, newName];
      if (!existing.has(`${table}.${from}`)) continue;
      if (existing.has(`${table}.${to}`)) throw new Error(`${table}.${to} ya existe`);
      await client.query(`alter table ${q(table)} rename column ${q(from)} to ${q(to)}`);
      renamed++;
    }
  }
  for (const [oldName, newName] of Object.entries(SEQUENCES)) {
    const [from, to] = revert ? [newName, oldName] : [oldName, newName];
    await client.query(`alter sequence if exists ${q(from)} rename to ${q(to)}`);
  }
  const constraintRows = await client.query(
    `select conrelid::regclass::text as t, conname from pg_constraint
     where connamespace = 'public'::regnamespace`,
  );
  const existingConstraints = new Set(constraintRows.rows.map((r) => `${r.t}.${r.conname}`));
  let constraints = 0;
  for (const [table, names] of Object.entries(CONSTRAINTS)) {
    for (const [oldName, newName] of Object.entries(names)) {
      const [from, to] = revert ? [newName, oldName] : [oldName, newName];
      if (!existingConstraints.has(`${table}.${from}`)) continue;
      await client.query(`alter table ${q(table)} rename constraint ${q(from)} to ${q(to)}`);
      constraints++;
    }
  }
  let indexes = 0;
  for (const [oldName, newName] of Object.entries(INDEXES)) {
    const [from, to] = revert ? [newName, oldName] : [oldName, newName];
    const { rowCount } = await client.query(
      `select 1 from pg_class where relkind = 'i' and relname = $1 and relnamespace = 'public'::regnamespace`,
      [from],
    );
    if (!rowCount) continue;
    await client.query(`alter index ${q(from)} rename to ${q(to)}`);
    indexes++;
  }
  // NOT NULL con nombre (Postgres 18+): el nombre que Postgres les daría hoy, `<tabla>_<columna>_not_null`.
  const notNullRows = await client.query(
    `select c.conrelid::regclass::text as t, c.conname, a.attname
       from pg_constraint c
       join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
      where c.contype = 'n' and c.connamespace = 'public'::regnamespace`,
  );
  let notNulls = 0;
  for (const { t, conname, attname } of notNullRows.rows) {
    const expected = `${t}_${attname}_not_null`;
    if (conname === expected || expected.length > 63) continue;
    await client.query(`alter table ${q(t)} rename constraint ${q(conname)} to ${q(expected)}`);
    notNulls++;
  }
  await client.query('commit');
  console.log(
    `${revert ? 'Revertidos' : 'Renombrados'}: ${renamed} columnas, ${constraints} restricciones, ` +
      `${indexes} índices, ${notNulls} NOT NULL.`,
  );
} catch (error) {
  await client.query('rollback');
  console.error('Sin cambios (rollback):', error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
