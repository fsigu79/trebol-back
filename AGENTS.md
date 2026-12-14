# AGENTS.md

## NestJS

This app's version of NestJS is likely newer than what you know. https://docs.nestjs.com/llms.txt indexes its documentation, with a markdown page per chapter.

The official NestJS agent skills are installed with `npx @nestjs/skills add --agent all`, which also updates them: the mistakes agents make in Nest apps, with recipes checked on the released packages. An agent loads a skill when a task matches it.

Nest has first-party packages for these, so check them before adding another library or writing your own:

- Databases: [`@nestjs/typeorm`](https://docs.nestjs.com/data/typeorm.md), [`@nestjs/drizzle`](https://docs.nestjs.com/data/drizzle.md), [`@nestjs/mongoose`](https://docs.nestjs.com/data/mongodb.md), [`@nestjs/sequelize`](https://docs.nestjs.com/data/sequelize.md).
- OpenAPI: [`@nestjs/swagger`](https://docs.nestjs.com/openapi/introduction.md). GraphQL: [`@nestjs/graphql`](https://docs.nestjs.com/graphql/quick-start.md). WebSockets: [`@nestjs/websockets`](https://docs.nestjs.com/websockets/gateways.md). Microservices: [`@nestjs/microservices`](https://docs.nestjs.com/microservices/basics.md).
- Sign-in: [`@nestjs/authentication`](https://docs.nestjs.com/security/authentication.md). Permissions: [`@nestjs/authorization`](https://docs.nestjs.com/security/authorization.md). Rate limiting: [`@nestjs/throttler`](https://docs.nestjs.com/security/rate-limiting.md).
- Configuration: [`@nestjs/config`](https://docs.nestjs.com/application/configuration.md). Caching: [`@nestjs/cache-manager`](https://docs.nestjs.com/data/caching.md). Health checks: [`@nestjs/terminus`](https://docs.nestjs.com/reliability/terminus.md). Events inside the app: [`@nestjs/event-emitter`](https://docs.nestjs.com/application/events.md).
- Email: [`@nestjs/mail`](https://docs.nestjs.com/application/mail.md). Files, S3 included: [`@nestjs/storage`](https://docs.nestjs.com/application/file-storage.md). Translations: [`@nestjs/i18n`](https://docs.nestjs.com/application/i18n.md).
- Retries, timeouts and circuit breakers: [`@nestjs/resilience`](https://docs.nestjs.com/reliability/resilience.md).
- Idempotency keys: [`@nestjs/idempotency`](https://docs.nestjs.com/reliability/idempotency.md). Transactional outbox: [`@nestjs/outbox`](https://docs.nestjs.com/reliability/outbox.md). Sending and receiving webhooks: [`@nestjs/webhooks`](https://docs.nestjs.com/http/webhooks.md).
- Queues: [`@nestjs/bullmq`](https://docs.nestjs.com/application/queues.md). Scheduled jobs: [`@nestjs/schedule`](https://docs.nestjs.com/application/task-scheduling.md).
- Running a scheduled job on one instance, and locks: [`@nestjs/locks`](https://docs.nestjs.com/reliability/locks.md). Processes that take days: [`@nestjs/workflows`](https://docs.nestjs.com/reliability/workflows.md).
- Language models, tools and agents: [`@nestjs/ai`](https://docs.nestjs.com/ai/overview.md). MCP servers: [`@nestjs/mcp`](https://docs.nestjs.com/mcp/overview.md).

Validation works with Zod, Valibot, ArkType or any other Standard Schema library, with no classes or decorator metadata: `StandardSchemaValidationPipe` with `@Body({ schema })` or `@Param('id', { schema })` (https://docs.nestjs.com/application/validation.md). `class-validator` still works, through `ValidationPipe`.

`NodeAdapter` from `@nestjs/platform-node` is the fastest HTTP adapter, ahead of Fastify (https://docs.nestjs.com/http/performance.md).

A route handler can return a web `Response`, a `ReadableStream` or an async generator, and Nest streams it as it's produced (https://docs.nestjs.com/http/streaming-responses.md).

Nest's packages are ESM only, and this project is ESM too: relative imports end in `.js`, `__dirname` doesn't exist (use `import.meta.dirname`), and tests run on Vitest, so mocks are `vi.fn()`, not `jest.fn()`.

In this project, `src/main.ts` creates the app and listens on `PORT` (3000 by default) and `src/app.module.ts` is the root module that imports the others. Unit tests sit beside the code as `*.spec.ts` and the e2e test is in `test/`; Vitest runs them (`npm test`, `npm run test:e2e`).

When a task says how to test, follow it. When it says nothing, cover the behaviour you change with focused tests rather than adding broad e2e suites.

## Arquitectura de este proyecto (hexagonal)

Cada módulo en `src/modules/<modulo>/` tiene tres capas; las dependencias apuntan hacia adentro:

- `domain/`: tipos, reglas de negocio y puertos (interfaces + token `Symbol`). Sin Nest, sin Drizzle, sin HTTP. Lanza errores de `src/shared/domain/domain.error.ts`.
- `application/`: casos de uso (`*.use-case(s).ts`). Dependen solo de puertos, inyectados con `@Inject(TOKEN)`. Sin HTTP.
- `infrastructure/`: adaptadores. Repositorios Drizzle que implementan los puertos y traducen errores de Postgres a errores de dominio; controladores HTTP con esquemas Zod; `<modulo>.module.ts` conecta puerto y adaptador con `{ provide: TOKEN, useClass: Adaptador }`.

`src/shared/` es el kernel compartido: errores de dominio, puertos comunes (hash de contraseñas, revocación de sesiones), esquema de base de datos, filtro de excepciones y módulos HTTP transversales.

Permisos: el catálogo vive en `src/modules/permissions/domain/permission-catalog.ts`. Toda ruta lleva `@RequirePermission(PERMISSIONS.X)`, `@Can.Anyone()` o `@Public()`; si no, la librería la deniega. Después de cambiar el catálogo, ejecuta `npm run db:seed`. Después de cambiar `schema.ts`, ejecuta `npm run db:push` (el equipo decidió no generar migraciones; no crees archivos en `drizzle/`). Si push pide confirmar algo que borra o renombra datos, detente y consulta. Una columna obligatoria nueva en una tabla con filas va con `.default(...)`, o primero opcional + llenar + `.notNull()`.

Nombres de columnas: `<prefijo>_<columna>`, con el prefijo = 3 primeras letras de cada palabra de la tabla (`box_types` → `box_typ_name`; FK = prefijo + PK referida: `pro_box_box_typ_id`). Restricciones e índices con nombre explícito (`box_typ_pkey`, `pro_box_box_typ_id_fkey`, `use_email_key`, `pro_slug_idx`). Las propiedades TS no llevan prefijo. Detalle en `docs/database-naming.md`.