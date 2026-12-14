# Convención de nombres de la base de datos

## Tablas

En inglés, `snake_case` y en plural: `box_types`, `products`, `quote_request_items`.

## Columnas: `<prefijo>_<columna>`

El prefijo son las **3 primeras letras de cada palabra** del nombre de la tabla, unidas con `_`:

| Tabla | Prefijo | Ejemplo |
|---|---|---|
| `products` | `pro` | `pro_name` |
| `box_types` | `box_typ` | `box_typ_name`, `box_typ_detail` |
| `quote_request_items` | `quo_req_ite` | `quo_req_ite_position` |

- La llave primaria es `<prefijo>_id`, p. ej. `box_typ_id`.
- Una **llave foránea** es el prefijo de su tabla + el nombre completo de la PK a la que apunta:
  `product_boxes.pro_box_box_typ_id` → `box_types.box_typ_id`.
- `created_at` / `updated_at` salen de `...timestamps('<prefijo>')` en `schema.ts`.

## Restricciones e índices

Siempre con nombre explícito en `schema.ts`, armado con los nombres de columna (que ya llevan el prefijo):

| Tipo | Nombre | Ejemplo |
|---|---|---|
| Llave primaria | `<prefijo>_pkey` | `box_typ_pkey`, `pro_col_pkey` (compuesta) |
| Llave foránea | `<columna>_fkey` | `pro_box_box_typ_id_fkey` |
| UNIQUE | `<columna>_key` | `use_email_key` |
| CHECK | `<columna>_check` | `quo_req_status_check` |
| Índice (también los únicos) | `<columna>[_<otras columnas sin prefijo>]_idx` | `pro_ima_pro_id_position_idx`, `cat_name_lower_idx` |

Como `.primaryKey()` y `.references()` no aceptan nombre, la PK y las FK se declaran en la lista de
la tabla con `primaryKey({ name, columns })` y `foreignKey({ name, columns, foreignColumns })`.
Los NOT NULL los nombra Postgres solo (`<tabla>_<columna>_not_null`).

Antes de crear una tabla, verifica que su prefijo no lo use otra (`grep "timestamps('xxx')"` y los
nombres de columna en `schema.ts`). Si choca, consulta antes de inventar otro.

## En el código no cambia nada

Las propiedades de Drizzle siguen en `camelCase` y sin prefijo (`boxTypes.name`, `products.categoryId`):
el prefijo solo existe en SQL. El código, la API y los frontends no lo ven.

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

Para saber qué llave foránea falló, usa `foreignKeyViolation(error).table` (la tabla donde se
escribía; ver `drizzle-product.repository.ts`).

## Migración de 2026-12-14

Columnas, restricciones, índices, NOT NULL y la secuencia de `quo_req_number` se renombraron con
`scripts/db/standardize-column-names.mjs`: una transacción, idempotente; `--revert` vuelve a los
nombres anteriores (junto con el `schema.ts` de antes). Ningún dato cambió.
