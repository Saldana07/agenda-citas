# Agenda — reservas para peluquerías, barberías y spas

SaaS multi-tenant para agendar citas. Cada negocio tiene su página pública
(`/tu-negocio`) donde los clientes reservan **sin crear cuenta**, y un panel
(`/panel`) para el equipo: agenda en tiempo real, servicios, profesionales,
horarios, bloqueos, clientes y miembros.

Zona horaria por defecto `America/Bogota`, interfaz en español (es-CO), precios
en COP.

- [docs/seguridad.md](docs/seguridad.md): cada medida de seguridad y cómo verificarla.
- [docs/decisiones.md](docs/decisiones.md): decisiones de diseño no especificadas.
- [docs/checklist-produccion.md](docs/checklist-produccion.md): pasos antes de salir a producción.

## Stack

Next.js 16 (App Router, TypeScript estricto) · Tailwind CSS 4 + shadcn/ui ·
Supabase (Postgres 17, Auth, Storage, Realtime) con `@supabase/ssr` · Zod +
React Hook Form · date-fns + date-fns-tz · Resend + React Email · Sentry ·
Serwist (PWA) · Cloudflare Turnstile · Upstash Ratelimit · Vitest · Playwright
· pgTAP · ESLint + Prettier · GitHub Actions · Vercel.

## Requisitos

- Node.js 22 o superior (CI usa 24) y npm.
- Docker Desktop en ejecución (lo usa la CLI de Supabase para el entorno local).
- La CLI de Supabase viene como dependencia de desarrollo (`npx supabase …`).

## Puesta en marcha local

```bash
# 1. Dependencias
npm install

# 2. Supabase local (Postgres, Auth, Storage, Realtime, Mailpit)
npm run db:start
#    Al terminar muestra las URLs y claves locales; también con: npx supabase status

# 3. Migraciones + datos de ejemplo
npm run db:reset

# 4. Variables de entorno
cp .env.example .env.local
#    Completa NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY y SUPABASE_SERVICE_ROLE_KEY
#    con lo que muestra `npx supabase status`, y genera CRON_SECRET:
#    node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"

# 5. App
npm run dev
```

Abre:

- <http://localhost:3000/barberia-demo>: página pública del negocio de ejemplo.
- <http://localhost:3000/login>: panel. Usuario de ejemplo `dueno@demo.test`, contraseña `DemoAgenda2026` (solo existe en local, creado por `supabase/seed.sql`).
- <http://127.0.0.1:54324>: Mailpit, donde llegan los correos de Auth en local.
- <http://127.0.0.1:54323>: Supabase Studio.

Los correos transaccionales (confirmación, recordatorio, invitaciones) se
envían con Resend; sin `RESEND_API_KEY` se omiten y se registra un aviso. Para
ver las plantillas: `npm run email:dev` (<http://localhost:3001>).

## Variables de entorno

Documentadas en [`.env.example`](.env.example). Resumen:

| Variable                                                  | Pública     | Uso                                                                      |
| --------------------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `NEXT_PUBLIC_SITE_URL`                                    | sí          | URL base para enlaces en correos y redirecciones de Auth.                |
| `NEXT_PUBLIC_SUPABASE_URL`                                | sí          | URL del proyecto Supabase.                                               |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`                    | sí          | Clave publicable (anon). La protección la da RLS.                        |
| `SUPABASE_SERVICE_ROLE_KEY`                               | **no**      | Solo servidor (`server-only`): reserva pública, gestión por token, cron. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | sí / **no** | Anti-bots en la reserva. En local, claves de prueba de Cloudflare.       |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`     | **no**      | Rate limiting. Obligatorias en producción.                               |
| `RATE_LIMIT_MEMORIA`                                      | **no**      | `1` = limitador en memoria, solo desarrollo/CI. Prohibido en producción. |
| `RESEND_API_KEY` / `EMAIL_FROM`                           | **no**      | Correos transaccionales.                                                 |
| `CRON_SECRET`                                             | **no**      | Protege `/api/cron/recordatorios` (32+ caracteres).                      |
| `NEXT_PUBLIC_SENTRY_DSN`                                  | sí          | Errores en Sentry (opcional en local).                                   |
| `SENTRY_ORG` / `SENTRY_PROJECT` / `SENTRY_AUTH_TOKEN`     | **no**      | Subida de source maps en el build.                                       |

## Scripts

| Script                            | Qué hace                                                |
| --------------------------------- | ------------------------------------------------------- |
| `npm run dev`                     | Servidor de desarrollo.                                 |
| `npm run build` / `npm start`     | Build y servidor de producción.                         |
| `npm run lint`                    | ESLint (0 advertencias permitidas).                     |
| `npm run format` / `format:check` | Prettier.                                               |
| `npm run typecheck`               | `next typegen` + `tsc --noEmit`.                        |
| `npm test`                        | Pruebas unitarias (Vitest).                             |
| `npm run test:e2e`                | Pruebas end-to-end (Playwright; levanta build + start). |
| `npm run db:start` / `db:stop`    | Supabase local.                                         |
| `npm run db:reset`                | Reaplica migraciones y `seed.sql`.                      |
| `npm run db:test`                 | Pruebas pgTAP de RLS y reglas de negocio.               |
| `npm run db:types`                | Regenera `lib/database.types.ts`.                       |

## Pruebas

```bash
npm test             # unitarias: disponibilidad, fechas, tokens, validaciones, privacidad…
npm run db:test      # pgTAP: aislamiento entre negocios, anon, staff, solapes, reserva pública
npx playwright install chromium   # solo la primera vez
npm run test:e2e     # e2e (necesita Supabase local con la semilla y .env.local)
```

Para correr solo las e2e que no requieren base de datos:
`E2E_SIN_BD=1 npm run test:e2e`.

La lógica de horarios está en [`lib/disponibilidad.ts`](lib/disponibilidad.ts)
(función pura, con pruebas de bordes) y su equivalente SQL en
`private.calcular_disponibilidad`. La restricción de exclusión de la BD es la
última palabra ante reservas simultáneas.

## Estructura

```
app/                 rutas (página pública /[slug], /reserva/[token], /panel, /api/cron)
features/<dominio>/  acciones de servidor, esquemas Zod y componentes por dominio
lib/                 utilidades puras, clientes de Supabase, seguridad, entorno
components/ui/       componentes shadcn/ui
emails/              plantillas React Email
supabase/            config, migraciones, semilla, pruebas pgTAP, plantillas de Auth
e2e/                 pruebas Playwright
docs/                seguridad, decisiones, checklist
```

## Despliegue

### Supabase

1. Crea el proyecto en <https://supabase.com/dashboard> (región `sa-east-1` recomendada).
2. Enlaza y aplica migraciones (sin la semilla):
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push
   ```
3. En **Authentication → URL Configuration**: _Site URL_ = `https://tu-dominio`; _Redirect URLs_ = `https://tu-dominio/auth/confirm`.
4. En **Authentication → Email Templates** pega las plantillas de `supabase/templates/`.
5. Activa MFA (TOTP) y configura SMTP propio (Resend).

### Vercel

1. Importa el repositorio en Vercel (framework Next.js detectado automáticamente).
2. Configura las variables de entorno de la tabla anterior para _Production_ y _Preview_ (sin `RATE_LIMIT_MEMORIA`).
3. Despliega. El cron de recordatorios se registra desde [`vercel.json`](vercel.json) y Vercel envía `Authorization: Bearer $CRON_SECRET` automáticamente.
4. Asigna el dominio y actualiza `NEXT_PUBLIC_SITE_URL` y las URLs de Auth en Supabase.

Antes de abrir al público, recorre [docs/checklist-produccion.md](docs/checklist-produccion.md).
