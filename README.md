# trebol-back

Backend of the Trebol Roses project (the API consumed by `trebol-web` and `admin-web`).

## Trébol: admin backend

NestJS 12 API to manage users, profiles, roles and permissions. Hexagonal architecture, PostgreSQL with Drizzle and JWT with rotating refresh tokens.

## Getting started

```bash
cp .env.example .env            # and edit DATABASE_URL, JWT_SECRET and SEED_ADMIN_*
# in psql:  CREATE DATABASE trebol;
npm install
npm run db:push                 # creates/updates the tables from schema.ts
npm run db:seed                 # permissions, SUPER_ADMIN role and first administrator
npm run start:dev               # http://localhost:3000/api   ·   Swagger: http://localhost:3000/docs
```

| Script | What it does |
| --- | --- |
| `npm run start:dev` | API with automatic reload |
| `npm test` | unit tests (Vitest) |
| `npm run db:push` | makes the database match `schema.ts` (creates/changes tables, columns and indexes), with no migration files |
| `npm run db:generate -- --name=<change>` / `npm run db:migrate` | only if a versioned migration is ever needed (e.g. backfilling data when adding a required column) |
| `npm run db:seed` | syncs the permission catalog (idempotent) |
| `npm run db:studio` | visual database explorer |

**Database changes:** change `schema.ts` and run `npm run db:push` (like TypeORM's `synchronize`/`alter`).
If the change deletes or renames something, drizzle-kit asks before touching data. For a new required column
on a table with rows, add it with `.default(...)` or first as optional, backfill it and then mark it `.notNull()`.
The `drizzle/` folder keeps the migrations from the start of the project as history; there's no need to add more.

## Structure

```
src/
├─ config/env.ts                    environment variables validated with Zod
├─ shared/                          shared kernel
│  ├─ domain/                       domain errors, pagination
│  ├─ application/ports/            common ports: password hashing, session revocation
│  └─ infrastructure/
│     ├─ database/                  schema.ts (Drizzle), connection, seed
│     ├─ security/                  adapters for the common ports
│     └─ http/                      error filter, rate limiting, /health
└─ modules/
   ├─ auth/          login, refresh, logout, /me, JWT provider, permission policy
   ├─ users/         users CRUD, role assignment, my profile
   ├─ roles/         roles CRUD and their permissions
   ├─ categories/    product categories (one or none per product)
   ├─ product-options/ colors, stem lengths and box types assigned to products
   ├─ products/      general catalog: name, category, status, best seller, photos and options
   ├─ site-content/  editable website content, per page (home: hero, product lines, Our Origin, certifications and How to buy)
   └─ permissions/   permission catalog
      ├─ domain/          entities, rules and ports (no Nest or Drizzle)
      ├─ application/     use cases
      └─ infrastructure/  adapters: Drizzle repository, HTTP controller, Zod schemas
```

Dependencies point inward: `infrastructure → application → domain`. To swap Drizzle for another ORM, write another adapter for the port (`UserRepository`, `RoleRepository`…) and change the `useClass` in the module.

## Endpoints (`/api`)

| Method | Route | Permission |
| --- | --- | --- |
| POST | `/auth/login` | public (5 attempts/min per IP) |
| POST | `/auth/refresh` · `/auth/logout` | public (with refresh token) |
| GET | `/auth/me` | authenticated: returns user, roles and permissions |
| GET / PATCH | `/profile` | authenticated |
| PUT | `/profile/password` | authenticated |
| GET | `/users?page=&limit=&search=&isActive=&roleId=` | `users.read` |
| GET | `/users/:id` | `users.read` |
| POST | `/users` | `users.create` |
| PATCH | `/users/:id` | `users.update` |
| PUT | `/users/:id/roles` | `users.assign-roles` |
| PUT | `/users/:id/password` | `users.reset-password` |
| DELETE | `/users/:id` | `users.delete` |
| GET | `/roles` · `/roles/:id` | `roles.read` |
| POST | `/roles` | `roles.create` |
| PATCH | `/roles/:id` | `roles.update` |
| PUT | `/roles/:id/permissions` | `roles.assign-permissions` |
| DELETE | `/roles/:id` | `roles.delete` |
| GET | `/permissions` | `permissions.read` |
| GET | `/site/home/hero` | public: active `{ slides }` in order (consumed by `trebol-web`) |
| GET | `/site/home/hero/slides` · `/site/home/hero/slides/:id` | `site-content.update`: all, active and inactive |
| POST | `/site/home/hero/slides` | `site-content.update`: creates a slide at the end (max. 10) |
| PUT | `/site/home/hero/slides/:id` | `site-content.update`: title, description, buttons and `isActive` |
| DELETE | `/site/home/hero/slides/:id` | `site-content.update`: deletes the slide and its image |
| PUT | `/site/home/hero/order` | `site-content.update`: `{ ids }` of all slides in the new order |
| POST | `/site/home/hero/slides/:id/image` | `site-content.update`: `multipart/form-data`, field `image` (JPG, PNG, WebP or AVIF, max. 5 MB) |
| DELETE | `/site/home/hero/slides/:id/image` | `site-content.update` |
| GET | `/site/home/product-lines` | public: `{ title, text, lines }` with the active lines in order (consumed by `trebol-web`) |
| GET · PUT | `/site/home/product-lines/header` | `site-content.update`: section title and description |
| GET | `/site/home/product-lines/lines` · `/site/home/product-lines/lines/:id` | `site-content.update`: all, active and inactive |
| POST | `/site/home/product-lines/lines` | `site-content.update`: creates a line at the end (max. 4, one per grid slot) |
| PUT | `/site/home/product-lines/lines/:id` | `site-content.update`: `name`, `href`, `linkLabel` and `isActive` |
| DELETE | `/site/home/product-lines/lines/:id` | `site-content.update`: deletes the line and its image |
| PUT | `/site/home/product-lines/order` | `site-content.update`: `{ ids }` of all lines in the new order |
| POST · DELETE | `/site/home/product-lines/lines/:id/image` | `site-content.update`: same as the hero image |
| GET | `/site/home/origin` | public: "Our Origin" (`eyebrow`, `title`, `text`, `cta`, `imageUrl`); if never edited, returns the default content |
| PUT | `/site/home/origin` | `site-content.update`: label, title, text and button |
| POST · DELETE | `/site/home/origin/image` | `site-content.update`: same as the hero image; without an image the site uses its own |
| GET | `/site/home/certifications` | public: title, `intro`, `cta`, `items` (`{ name, text }`, 1 to 4) and `imageUrl` (background) |
| PUT | `/site/home/certifications` | `site-content.update`: all the content, with the list in order |
| POST · DELETE | `/site/home/certifications/image` | `site-content.update`: background image |
| GET | `/site/home/how-to-buy` | public: title, `text`, `cta`, `items` (paths `{ title, text }`, 1 to 4) and `imageUrl` |
| PUT | `/site/home/how-to-buy` | `site-content.update`: all the content, with the paths in order |
| POST · DELETE | `/site/home/how-to-buy/image` | `site-content.update`: section image |
| GET | `/site/catalog` | public: catalog banner (`/shop-all` and categories): `banner: { title, subtitle }` and `bannerImageUrl` (null = the site default) |
| PUT | `/site/catalog` | `site-content.update`: banner title (the "All Products" heading) and subtitle |
| POST · DELETE | `/site/catalog/banner-image` | `site-content.update`: banner image |
| GET | `/categories` | `categories.read`: all, by name, with `isActive` and `productCount` |
| POST · PUT | `/categories` · `/categories/:id` | `categories.create` / `categories.update`: `{ name }` (max. 60, unique case-insensitively → 409) |
| PATCH | `/categories/:id/active` | `categories.update`: `{ isActive }`. Inactive: the admin doesn't offer it when assigning and the site doesn't show its name; products keep it |
| DELETE | `/categories/:id` | `categories.delete`: 409 if any product uses it |
| GET | `/colors` · `/stem-lengths` · `/box-types` | `product-options.read`: all, with `isActive` and `productCount` (distinct products using it). Colors and boxes by name; lengths in natural order (`40 CM` < `50-60 CM` < `100 CM`) |
| POST · PUT | `/colors` · `/colors/:id` | `product-options.create` / `product-options.update`: `{ name, hex }` (name max. 40, unique → 409; `hex` `#RRGGBB`, stored uppercase) |
| POST · PUT | `/stem-lengths` · `/stem-lengths/:id` | `product-options.create` / `product-options.update`: `{ label, detail? }` (`label` free text max. 40, unique → 409; `detail` max. 60, empty = null) |
| POST · PUT | `/box-types` · `/box-types/:id` | `product-options.create` / `product-options.update`: `{ name, detail? }` (same as lengths) |
| PATCH | `/colors/:id/active` · `/stem-lengths/:id/active` · `/box-types/:id/active` | `product-options.update`: `{ isActive }`. Products that already have it keep it |
| DELETE | `/colors/:id` · `/stem-lengths/:id` · `/box-types/:id` | `product-options.delete`: 409 if any product uses it |
| GET | `/products/published` | public, Best Sellers section of `trebol-web`: active `{ products }` **and** with `isBestSeller`, with a photo, in order, with their `category` name (null if inactive) |
| GET | `/products` · `/products/:id` | `products.read`: all, with their photos (`images: [{ id, url }]`, the first is the main one) and their configuration in order: `colors: [{ id, name, hex, isActive }]`, `stemLengths: [{ id, label, detail, isActive }]`, `boxes: [{ boxTypeId, name, detail, isActive, stemsPerBox, stemsPerBunch }]` (`stemsPerBunch` null when not sold by the bunch) |
| POST | `/products` | `products.create`: `{ name, isActive, isBestSeller?, categoryId?, colorIds?, stemLengthIds?, boxes? }`; it starts with no photos, so it can only be created inactive. Missing lists = `[]` |
| PUT | `/products/:id` | `products.update`: name, `categoryId` (null = no category; missing too), `isBestSeller` (missing = false) and `isActive` (active requires at least one photo). `colorIds`, `stemLengthIds` and `boxes` (`[{ boxTypeId, stemsPerBox, stemsPerBunch? }]`, 1 to 10000 stems; stems per bunch must divide stems per box): **missing ones are kept**; present ones replace the list in that order. Duplicates → 400; nonexistent option → 422; inactive options are allowed |
| DELETE | `/products/:id` | `products.delete`: deletes the product and its photos |
| PUT | `/products/order` | `products.update`: `{ ids }` of all products in the new order |
| POST | `/products/:id/images` | `products.update`: one photo per request, field `image` (JPG, PNG, WebP or AVIF, max. 5 MB; up to 8 per product) |
| PUT | `/products/:id/images/order` | `products.update`: `{ ids }` of its photos; the first becomes the main one |
| DELETE | `/products/:id/images/:imageId` | `products.update`: the only photo of an active product can't be removed |

Outside `/api`: `GET /health` and `GET /media/<key>`, which serves uploaded files (public, long cache, `Cross-Origin-Resource-Policy: cross-origin` so the website can show them).

`SUPER_ADMIN` has every permission. Business rules included: nobody can deactivate, delete or change their own roles; system roles and roles with assigned users can't be deleted; deactivating a user or changing their password ends their sessions.

## Uploaded files

They're stored on local disk, in `STORAGE_ROOT/media` (by default `./storage`, ignored by git), and published as `APP_URL/media/<key>`. The type is checked by reading the file's bytes, not the extension. To move to S3, swap the `media` disk in `src/shared/infrastructure/storage/media-storage.module.ts` for an S3 disk from `@nestjs/storage`; nothing else changes.

| Variable | Default | Use |
| --- | --- | --- |
| `APP_URL` | `http://localhost:3000` | public URL of the backend, used to build image URLs |
| `STORAGE_ROOT` | `storage` | folder where files are stored |

## Access without login (development only)

`AUTH_DEV_BYPASS=true` lets requests **without a token** coming from this same machine through as `SUPER_ADMIN`, to use `admin-web` while login isn't set up. An invalid token still gets 401. With `NODE_ENV=production` the app won't start if it's enabled.

## Adding a permission

1. Add it in `src/modules/permissions/domain/permission-catalog.ts`.
2. Protect the route with `@RequirePermission(PERMISSIONS.MY_PERMISSION)`.
3. Run `npm run db:seed`.

## Authentication from Angular

- `login` returns `{ accessToken, expiresIn, refreshToken, user }`. Send `Authorization: Bearer <accessToken>` on every request.
- The access token lasts 15 minutes. If you get a 401, call `/auth/refresh` with the `refreshToken`, which only works once and returns a new pair. If a refresh token is reused, the whole session is revoked.
- Use `user.permissions` from `/auth/me` to show the menu, guard routes and hide buttons. The backend validates every request again.
