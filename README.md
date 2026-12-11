# trebol-back

Backend del proyecto Trebol Roses (API que consumen `trebol-web` y `admin-web`).

## Trébol: backend administrativo

API en NestJS 12 para gestionar usuarios, perfiles, roles y permisos. Arquitectura hexagonal, PostgreSQL con Drizzle y JWT con refresh tokens rotativos.

## Puesta en marcha

```bash
cp .env.example .env            # y edita DATABASE_URL, JWT_SECRET y SEED_ADMIN_*
# en psql:  CREATE DATABASE trebol;
npm install
npm run db:push                 # crea/actualiza las tablas según schema.ts
npm run db:seed                 # permisos, rol SUPER_ADMIN y primer administrador
npm run start:dev               # http://localhost:3000/api   ·   Swagger: http://localhost:3000/docs
```

| Script | Qué hace |
| --- | --- |
| `npm run start:dev` | API con recarga automática |
| `npm test` | pruebas unitarias (Vitest) |
| `npm run db:push` | deja la base igual a `schema.ts` (crea/cambia tablas, columnas e índices), sin archivos de migración |
| `npm run db:generate -- --name=<cambio>` / `npm run db:migrate` | solo si algún día se necesita una migración versionada (p. ej. llenar datos al agregar una columna obligatoria) |
| `npm run db:seed` | sincroniza el catálogo de permisos (es idempotente) |
| `npm run db:studio` | explorador visual de la base |

**Cambios de base de datos:** se cambia `schema.ts` y se corre `npm run db:push` (como el `synchronize`/`alter` de TypeORM).
Si el cambio borra o renombra algo, drizzle-kit pregunta antes de tocar datos. Para una columna nueva obligatoria
en una tabla con filas, agrégala con `.default(...)` o primero opcional, llénala y luego márcala `.notNull()`.
La carpeta `drizzle/` guarda las migraciones del inicio del proyecto como historial; ya no hace falta agregar más.

## Estructura

```
src/
├─ config/env.ts                    variables de entorno validadas con Zod
├─ shared/                          kernel compartido
│  ├─ domain/                       errores de dominio, paginación
│  ├─ application/ports/            puertos comunes: hash de contraseñas, revocar sesiones
│  └─ infrastructure/
│     ├─ database/                  schema.ts (Drizzle), conexión, seed
│     ├─ security/                  adaptadores de los puertos comunes
│     └─ http/                      filtro de errores, límite de peticiones, /health
└─ modules/
   ├─ auth/          login, refresh, logout, /me, proveedor JWT, política de permisos
   ├─ users/         CRUD de usuarios, asignación de roles, mi perfil
   ├─ roles/         CRUD de roles y sus permisos
   ├─ categories/    categorías de productos (una o ninguna por producto)
   ├─ product-options/ colores, largos de tallo y tipos de caja que se asignan a los productos
   ├─ products/      catálogo general: nombre, categoría, estado, best seller, fotos y opciones
   ├─ site-content/  contenido editable del sitio web, por página (home: hero, product lines, Our Origin, certificaciones y How to buy)
   └─ permissions/   catálogo de permisos
      ├─ domain/          entidades, reglas y puertos (sin Nest ni Drizzle)
      ├─ application/     casos de uso
      └─ infrastructure/  adaptadores: repositorio Drizzle, controlador HTTP, esquemas Zod
```

Las dependencias apuntan hacia adentro: `infrastructure → application → domain`. Para cambiar Drizzle por otro ORM, se escribe otro adaptador del puerto (`UserRepository`, `RoleRepository`…) y se cambia el `useClass` en el módulo.

## Endpoints (`/api`)

| Método | Ruta | Permiso |
| --- | --- | --- |
| POST | `/auth/login` | público (5 intentos/min por IP) |
| POST | `/auth/refresh` · `/auth/logout` | público (con refresh token) |
| GET | `/auth/me` | autenticado: devuelve usuario, roles y permisos |
| GET / PATCH | `/profile` | autenticado |
| PUT | `/profile/password` | autenticado |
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
| GET | `/site/home/hero` | público: `{ slides }` activos y en orden (lo consume `trebol-web`) |
| GET | `/site/home/hero/slides` · `/site/home/hero/slides/:id` | `site-content.update`: todos, activos e inactivos |
| POST | `/site/home/hero/slides` | `site-content.update`: crea un slide al final (máx. 10) |
| PUT | `/site/home/hero/slides/:id` | `site-content.update`: título, descripción, botones y `isActive` |
| DELETE | `/site/home/hero/slides/:id` | `site-content.update`: borra el slide y su imagen |
| PUT | `/site/home/hero/order` | `site-content.update`: `{ ids }` de todos los slides en el nuevo orden |
| POST | `/site/home/hero/slides/:id/image` | `site-content.update`: `multipart/form-data`, campo `image` (JPG, PNG, WebP o AVIF, máx. 5 MB) |
| DELETE | `/site/home/hero/slides/:id/image` | `site-content.update` |
| GET | `/site/home/product-lines` | público: `{ title, text, lines }` con las líneas activas en orden (lo consume `trebol-web`) |
| GET · PUT | `/site/home/product-lines/header` | `site-content.update`: título y descripción de la sección |
| GET | `/site/home/product-lines/lines` · `/site/home/product-lines/lines/:id` | `site-content.update`: todas, activas e inactivas |
| POST | `/site/home/product-lines/lines` | `site-content.update`: crea una línea al final (máx. 4, una por lugar de la grilla) |
| PUT | `/site/home/product-lines/lines/:id` | `site-content.update`: `name`, `href`, `linkLabel` e `isActive` |
| DELETE | `/site/home/product-lines/lines/:id` | `site-content.update`: borra la línea y su imagen |
| PUT | `/site/home/product-lines/order` | `site-content.update`: `{ ids }` de todas las líneas en el nuevo orden |
| POST · DELETE | `/site/home/product-lines/lines/:id/image` | `site-content.update`: igual que la imagen del hero |
| GET | `/site/home/origin` | público: "Our Origin" (`eyebrow`, `title`, `text`, `cta`, `imageUrl`); sin editar devuelve el contenido por defecto |
| PUT | `/site/home/origin` | `site-content.update`: etiqueta, título, texto y botón |
| POST · DELETE | `/site/home/origin/image` | `site-content.update`: igual que la imagen del hero; sin imagen el sitio usa la suya |
| GET | `/site/home/certifications` | público: título, `intro`, `cta`, `items` (`{ name, text }`, 1 a 4) e `imageUrl` (fondo) |
| PUT | `/site/home/certifications` | `site-content.update`: todo el contenido, con la lista en orden |
| POST · DELETE | `/site/home/certifications/image` | `site-content.update`: imagen de fondo |
| GET | `/site/home/how-to-buy` | público: título, `text`, `cta`, `items` (caminos `{ title, text }`, 1 a 4) e `imageUrl` |
| PUT | `/site/home/how-to-buy` | `site-content.update`: todo el contenido, con los caminos en orden |
| POST · DELETE | `/site/home/how-to-buy/image` | `site-content.update`: imagen de la sección |
| GET | `/categories` | `categories.read`: todas, por nombre, con `isActive` y `productCount` |
| POST · PUT | `/categories` · `/categories/:id` | `categories.create` / `categories.update`: `{ name }` (máx. 60, no se repite sin distinguir mayúsculas → 409) |
| PATCH | `/categories/:id/active` | `categories.update`: `{ isActive }`. Desactivada: el admin no la ofrece al asignar y el sitio no muestra su nombre; los productos la conservan |
| DELETE | `/categories/:id` | `categories.delete`: 409 si algún producto la usa |
| GET | `/colors` · `/stem-lengths` · `/box-types` | `product-options.read`: todos, con `isActive` y `productCount` (productos distintos que lo usan). Colores y cajas por nombre; largos en orden natural (`40 CM` < `50-60 CM` < `100 CM`) |
| POST · PUT | `/colors` · `/colors/:id` | `product-options.create` / `product-options.update`: `{ name, hex }` (nombre máx. 40, no se repite → 409; `hex` `#RRGGBB`, se guarda en mayúsculas) |
| POST · PUT | `/stem-lengths` · `/stem-lengths/:id` | `product-options.create` / `product-options.update`: `{ label, detail? }` (`label` texto libre máx. 40, no se repite → 409; `detail` máx. 60, vacío = null) |
| POST · PUT | `/box-types` · `/box-types/:id` | `product-options.create` / `product-options.update`: `{ name, detail? }` (igual que los largos) |
| PATCH | `/colors/:id/active` · `/stem-lengths/:id/active` · `/box-types/:id/active` | `product-options.update`: `{ isActive }`. Los productos que ya la tienen la conservan |
| DELETE | `/colors/:id` · `/stem-lengths/:id` · `/box-types/:id` | `product-options.delete`: 409 si algún producto la usa |
| GET | `/products/published` | público, sección Best Sellers de `trebol-web`: `{ products }` activos **y** con `isBestSeller`, con foto, en orden, con el nombre de su `category` (null si está desactivada) |
| GET | `/products` · `/products/:id` | `products.read`: todos, con sus fotos (`images: [{ id, url }]`, la primera es la principal) y su configuración en orden: `colors: [{ id, name, hex, isActive }]`, `stemLengths: [{ id, label, detail, isActive }]`, `boxes: [{ boxTypeId, name, detail, isActive, stemsPerBox }]` |
| POST | `/products` | `products.create`: `{ name, isActive, isBestSeller?, categoryId?, colorIds?, stemLengthIds?, boxes? }`; nace sin fotos, así que solo puede crearse inactivo. Listas ausentes = `[]` |
| PUT | `/products/:id` | `products.update`: nombre, `categoryId` (null = sin categoría; ausente también), `isBestSeller` (ausente = false) e `isActive` (activo exige al menos una foto). `colorIds`, `stemLengthIds` y `boxes` (`[{ boxTypeId, stemsPerBox }]`, 1 a 10000 tallos): **ausentes se conservan**; presentes reemplazan la lista en ese orden. Repetidos → 400; opción inexistente → 422; opciones desactivadas se permiten |
| DELETE | `/products/:id` | `products.delete`: borra el producto y sus fotos |
| PUT | `/products/order` | `products.update`: `{ ids }` de todos los productos en el nuevo orden |
| POST | `/products/:id/images` | `products.update`: una foto por petición, campo `image` (JPG, PNG, WebP o AVIF, máx. 5 MB; hasta 8 por producto) |
| PUT | `/products/:id/images/order` | `products.update`: `{ ids }` de sus fotos; la primera queda como principal |
| DELETE | `/products/:id/images/:imageId` | `products.update`: no se puede quitar la única foto de un producto activo |

Fuera de `/api`: `GET /health` y `GET /media/<clave>`, que sirve los archivos subidos (público, con caché larga, `Cross-Origin-Resource-Policy: cross-origin` para que la web los muestre).

`SUPER_ADMIN` tiene todos los permisos. Reglas de negocio incluidas: nadie puede desactivarse, borrarse ni cambiarse sus propios roles; no se pueden borrar roles del sistema ni roles con usuarios asignados; desactivar un usuario o cambiar su contraseña cierra sus sesiones.

## Archivos subidos

Se guardan en disco local, en `STORAGE_ROOT/media` (por defecto `./storage`, ignorado por git), y se publican como `APP_URL/media/<clave>`. El tipo se comprueba leyendo los bytes del archivo, no la extensión. Para pasar a S3, se cambia el disco `media` en `src/shared/infrastructure/storage/media-storage.module.ts` por un disco S3 de `@nestjs/storage`; nada más cambia.

| Variable | Por defecto | Uso |
| --- | --- | --- |
| `APP_URL` | `http://localhost:3000` | URL pública del backend, para armar las URLs de las imágenes |
| `STORAGE_ROOT` | `storage` | carpeta donde se guardan los archivos |

## Acceso sin login (solo desarrollo)

`AUTH_DEV_BYPASS=true` deja pasar como `SUPER_ADMIN` las peticiones **sin token** que vienen de esta misma máquina, para usar `admin-web` mientras no se configura el login. Un token inválido sigue dando 401. Con `NODE_ENV=production` la app no arranca si está activo.

## Agregar un permiso

1. Agrégalo en `src/modules/permissions/domain/permission-catalog.ts`.
2. Protege la ruta con `@RequirePermission(PERMISSIONS.MI_PERMISO)`.
3. Ejecuta `npm run db:seed`.

## Autenticación desde Angular

- `login` devuelve `{ accessToken, expiresIn, refreshToken, user }`. Envía `Authorization: Bearer <accessToken>` en cada petición.
- El access token dura 15 minutos. Si recibes 401, llama a `/auth/refresh` con el `refreshToken`, que solo sirve una vez y devuelve un par nuevo. Si un refresh token se reutiliza, se revoca toda la sesión.
- Usa `user.permissions` de `/auth/me` para mostrar el menú, proteger rutas y ocultar botones. El backend vuelve a validar cada petición.
