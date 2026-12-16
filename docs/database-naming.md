# Database naming convention

## Tables

In English, `snake_case` and plural: `box_types`, `products`, `quote_request_items`.

## Columns: `<prefix>_<column>`

The prefix is the **first 3 letters of each word** of the table name, joined with `_`:

| Table | Prefix | Example |
|---|---|---|
| `products` | `pro` | `pro_name` |
| `box_types` | `box_typ` | `box_typ_name`, `box_typ_detail` |
| `quote_request_items` | `quo_req_ite` | `quo_req_ite_position` |

- The primary key is `<prefix>_id`, e.g. `box_typ_id`.
- A **foreign key** is its table's prefix + the full name of the PK it points to:
  `product_boxes.pro_box_box_typ_id` → `box_types.box_typ_id`.
- `created_at` / `updated_at` come from `...timestamps('<prefix>')` in `schema.ts`.

## Constraints and indexes

Always explicitly named in `schema.ts`, built from the column names (which already carry the prefix):

| Type | Name | Example |
|---|---|---|
| Primary key | `<prefix>_pkey` | `box_typ_pkey`, `pro_col_pkey` (composite) |
| Foreign key | `<column>_fkey` | `pro_box_box_typ_id_fkey` |
| UNIQUE | `<column>_key` | `use_email_key` |
| CHECK | `<column>_check` | `quo_req_status_check` |
| Index (unique ones too) | `<column>[_<other columns without prefix>]_idx` | `pro_ima_pro_id_position_idx`, `cat_name_lower_idx` |

Since `.primaryKey()` and `.references()` don't accept a name, the PK and FKs are declared in the
table's list with `primaryKey({ name, columns })` and `foreignKey({ name, columns, foreignColumns })`.
Postgres names the NOT NULLs on its own (`<table>_<column>_not_null`).

Before creating a table, check that no other table uses its prefix (`grep "timestamps('xxx')"` and the
column names in `schema.ts`). If it clashes, ask before inventing another one.

## Nothing changes in the code

Drizzle properties stay `camelCase` and without a prefix (`boxTypes.name`, `products.categoryId`):
the prefix only exists in SQL. The code, the API and the frontends don't see it.

```ts
export const boxTypes = pgTable(
  'box_types',
  {
    id: uuid('box_typ_id').notNull().defaultRandom(),
    name: varchar('box_typ_name', { length: 40 }).notNull(),
    detail: varchar('box_typ_detail', { length: 60 }),
    ...timestamps('box_typ'),
  },
  (t) => [
    primaryKey({ name: 'box_typ_pkey', columns: [t.id] }),
    uniqueIndex('box_typ_name_lower_idx').on(sql`lower(${t.name})`),
  ],
);
```

To find out which foreign key failed, use `foreignKeyViolation(error).table` (the table being
written to; see `drizzle-product.repository.ts`).

## 2026-12-14 migration

Columns, constraints, indexes, NOT NULLs and the `quo_req_number` sequence were renamed with
`scripts/db/standardize-column-names.mjs`: one transaction, idempotent; `--revert` goes back to the
previous names (along with the previous `schema.ts`). No data changed.
