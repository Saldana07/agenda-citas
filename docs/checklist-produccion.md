# Checklist antes de producción

## Verificaciones pendientes en este repositorio

- [x] Migraciones, semilla y pgTAP ejecutados en local (49 pruebas pasan).
- [x] `lib/database.types.ts` regenerado con `npm run db:types` (CI verifica que esté al día).
- [x] E2E completas con base de datos (escritorio y móvil).
- [ ] Enviar correo de confirmación tras reprogramar por token (hoy solo se muestra el nuevo enlace en pantalla).

## Supabase (proyecto de producción)

- [ ] Proyecto en región cercana (p. ej. `sa-east-1`), plan con backups diarios / PITR.
- [ ] `npx supabase link` + `npx supabase db push` (migraciones). **No** ejecutes `seed.sql` en producción.
- [ ] Auth → URL Configuration: `Site URL` = dominio real; Redirect URLs = `https://tu-dominio/auth/confirm`.
- [ ] Auth → plantillas de correo: copiar las de `supabase/templates/` (usan `token_hash`).
- [ ] Auth → SMTP propio (Resend SMTP) para no depender del límite del correo integrado.
- [ ] Auth → contraseña mínima 10, con mayúsculas/minúsculas/dígitos; protección contra contraseñas filtradas activada.
- [ ] Auth → MFA TOTP habilitado. Pedir a todos los owners que lo activen en `/panel/seguridad`.
- [ ] Auth → CAPTCHA (Turnstile) en registro/login (opcional, recomendado).
- [ ] Revisar el _Security Advisor_ y el _Performance Advisor_ del dashboard: cero alertas.
- [ ] Confirmar que la Data API solo expone el esquema `public` (no `private`).
- [ ] Rotar la service role key si alguna vez se compartió.

## Vercel

- [ ] Variables de entorno de `.env.example` en _Production_ y _Preview_ (secretas marcadas como _Sensitive_). **Sin** `RATE_LIMIT_MEMORIA`.
- [ ] `NEXT_PUBLIC_SITE_URL` = dominio real con `https://`.
- [ ] `CRON_SECRET` aleatorio de 32+ caracteres. En plan Hobby, cambiar el cron a diario (ver `docs/decisiones.md`).
- [ ] Dominio propio + HTTPS; enviar el dominio a [hstspreload.org](https://hstspreload.org) cuando esté estable.
- [ ] Protección de despliegues _Preview_ (Vercel Authentication) para no exponer entornos de prueba.

## Servicios externos

- [ ] **Turnstile:** widget con el dominio real; claves de producción (no las de prueba).
- [ ] **Upstash:** base Redis en región cercana a Vercel.
- [ ] **Resend:** dominio verificado (SPF, DKIM, DMARC); `EMAIL_FROM` con ese dominio.
- [ ] **Sentry:** proyecto creado, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` (solo en build). Revisar _Data Scrubbing_ del lado de Sentry también.

## Legal (Colombia)

- [ ] Completar los `[CORCHETES]` de `/privacidad` (responsable, NIT, canal de PQR) y revisarla con un abogado.
- [ ] Registrar la base de datos en el RNBD de la SIC si aplica.
- [ ] Términos y condiciones del servicio para los negocios.
- [ ] Contrato de transmisión de datos con cada negocio (la plataforma es encargada; el negocio es responsable).

## Operación

- [ ] Alertas de Sentry (errores nuevos, picos) a un canal del equipo.
- [ ] Monitor de disponibilidad (p. ej. Better Stack / UptimeRobot) para `/` y el cron.
- [ ] Probar restauración de un backup.
- [ ] Correo `security@` y proceso para reportes de vulnerabilidades.
- [ ] Rama `main` protegida: CI obligatorio y revisión de PR.
- [ ] Prueba de carga básica del flujo de reserva (k6) y revisión de índices con `EXPLAIN`.
