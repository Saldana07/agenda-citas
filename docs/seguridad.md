# Seguridad

Cada medida, dónde está implementada y cómo verificarla. Los comandos suponen
`npx supabase start` y `npm run db:reset` ejecutados.

## 1. Aislamiento multi-tenant (RLS)

**Qué:** todas las tablas de `public` tienen RLS activado y ninguna política para
`anon`. Los miembros autenticados solo ven filas de negocios donde tienen
membresía activa. Las funciones auxiliares (`private.es_miembro`,
`private.es_profesional_propio`, …) son `SECURITY DEFINER` con
`SET search_path = ''` y viven en un esquema no expuesto por la API.

**Dónde:** `supabase/migrations/20261211000002_rls.sql`.

**Matriz de permisos:**

| Tabla                                        | owner                     | admin             | staff                                   | anon |
| -------------------------------------------- | ------------------------- | ----------------- | --------------------------------------- | ---- |
| negocios                                     | leer, editar              | leer, editar      | leer                                    | —    |
| miembros                                     | todo (vía RPC para altas) | gestionar `staff` | leer                                    | —    |
| invitaciones                                 | todo                      | invitar `staff`   | —                                       | —    |
| servicios, profesionales, horarios, bloqueos | todo                      | todo              | leer                                    | —    |
| clientes                                     | todo                      | todo              | leer, crear                             | —    |
| citas                                        | todo                      | todo              | leer todas; crear/editar solo las suyas | —    |
| audit_log                                    | leer                      | leer              | —                                       | —    |
| tokens_gestion_cita                          | —                         | —                 | —                                       | —    |

**Verificar:**

```bash
npm run db:test   # supabase/tests/database/*.test.sql (pgTAP)
```

Las pruebas cubren: A no lee ni escribe datos de B; `anon` no lee tablas;
staff no edita citas de otro profesional ni se reasigna; admin no se convierte
en owner; no hay citas solapadas; el último owner no se puede eliminar.

Manual: con la clave publicable,
`curl "$SUPABASE_URL/rest/v1/clientes" -H "apikey: $ANON"` debe responder
`401/42501` (permiso denegado), nunca datos.

## 2. Integridad de la agenda

**Qué:** restricción de exclusión `citas_sin_cruces` (btree_gist) sobre
`tstzrange(inicio, ocupado_hasta)` por profesional, excepto citas canceladas.
`fin`, `ocupado_hasta` y `precio_cop` los calcula un trigger desde el
servicio, ignorando lo que envíe el cliente. CHECKs en duraciones, precios y
estados; FKs compuestas `(id, negocio_id)` impiden mezclar tenants.

**Verificar:** pgTAP (`23P01` en solapes; precio recalculado). En la UI, dos
reservas simultáneas del mismo horario: la segunda recibe
"Ese horario acaba de ser reservado, elige otro".

## 3. Acceso público solo por RPC

**Qué:** el público usa `obtener_negocio_publico`, `obtener_disponibilidad`
(solo devuelve horarios libres, nunca citas ni clientes) y, a través del
servidor, `crear_reserva_publica`. Las RPC de escritura solo las puede
ejecutar `service_role`, y el servidor las llama **después** de validar con
Zod, aplicar rate limit y verificar Turnstile.

**Dónde:** `supabase/migrations/20261211000003_rpc.sql`,
`features/reservas/server/acciones.ts`.

**Verificar:** `curl -X POST "$SUPABASE_URL/rest/v1/rpc/crear_reserva_publica" -H "apikey: $ANON" …`
→ `permission denied`. pgTAP lo comprueba.

## 4. Service role key

**Qué:** `SUPABASE_SERVICE_ROLE_KEY` solo se lee en `lib/env.server.ts` y se
usa en `lib/supabase/admin.ts`; ambos importan `server-only` (el build falla
si un componente cliente los importa). ESLint (`no-restricted-imports`)
prohíbe importar el cliente admin fuera de: reserva pública, gestión por
token y cron de recordatorios. Nunca lleva prefijo `NEXT_PUBLIC_`.

**Verificar:** `npm run lint`; `grep -r SERVICE_ROLE .next/static` tras
`npm run build` no debe encontrar nada.

## 5. Sesión y autenticación

**Qué:** en el servidor la sesión se valida con `supabase.auth.getUser()`
(`lib/auth/sesion.ts`) y con `getClaims()` (verificación de firma del JWT) en
`proxy.ts`; nunca solo con `getSession()`. Contraseña mínima de 10 caracteres
con mayúsculas, minúsculas y dígitos; confirmación de correo obligatoria;
enlace mágico sin creación de cuentas; mensajes de error genéricos (sin
enumeración de usuarios). MFA TOTP: si el usuario tiene un factor, todo el
panel —incluidas Server Actions y Route Handlers— exige `aal2`. El nivel actual
se lee del claim `aal` de un JWT verificado (`getClaims()`) y los factores, de
`getUser()`; no se usa `mfa.getAuthenticatorAssuranceLevel()` porque lee la
sesión de la cookie sin verificarla.

**Verificar:** sin cookie, `/panel/agenda` redirige a `/login` (e2e
`publico.spec.ts`). Con MFA activo, iniciar sesión solo con contraseña lleva a
`/login/mfa`.

## 6. Redirecciones seguras

**Qué:** el parámetro `next` se valida con `destinoSeguro()`: solo rutas
relativas internas; rechaza `//`, `\`, esquemas y caracteres de control
(también decodificados).

**Verificar:** `npm test -- redireccion`.

## 7. Validación de entrada

**Qué:** todo Server Action y Route Handler valida con Zod en el servidor,
aunque el cliente ya lo haga. Precio, duración y hora de fin nunca se aceptan
del cliente. Teléfonos se normalizan a E.164 con `libphonenumber-js`.

**Verificar:** `npm test` (esquemas). Enviar un precio en la petición no tiene
efecto (el esquema no lo incluye y el trigger lo recalcula).

## 8. Anti-abuso: Turnstile y rate limiting

**Qué:** la reserva pública exige Cloudflare Turnstile (verificado en el
servidor, con acción `reserva`, timeout de 5 s y _fail closed_). Upstash
Ratelimit por IP y por teléfono (hasheados con SHA-256 antes de enviarse a
Redis):

| Límite                            | Valor       |
| --------------------------------- | ----------- |
| Reserva por IP                    | 10 / 10 min |
| Reserva por teléfono              | 3 / hora    |
| Consulta de disponibilidad por IP | 60 / min    |
| Acciones con token por IP         | 20 / 10 min |

**Verificar:** con Upstash configurado, 11 reservas seguidas desde la misma IP
→ la 11.ª responde "Hiciste demasiadas solicitudes…".

## 9. Tokens de gestión de citas

**Qué:** 32 bytes aleatorios (`crypto.randomBytes`) en base64url. En la BD solo
se guarda el SHA-256. Caducan al inicio de la cita, son de un solo uso
(cancelar/reprogramar los consume) y la BD aplica
`politica_cancelacion_horas`. La página `/reserva/[token]` usa
`Referrer-Policy: no-referrer`, `noindex` y `Cache-Control: no-store`.

**Verificar:** pgTAP `02_reserva_publica.test.sql` (token de un solo uso,
política de cancelación). `select token_hash from tokens_gestion_cita` solo
muestra hashes.

### Lista de espera

Mismo modelo que la reserva pública: unirse exige Zod, límite por IP y por
teléfono, Turnstile (acción `lista_espera`) y una RPC concedida solo a
`service_role`. Los enlaces `/espera/<token>` usan tokens de 32 bytes de los
que solo se guarda el SHA-256, vencen al terminar el día pedido y son de un
solo uso (tomar el turno o salir de la lista los invalida). El equipo ve la
lista por RLS; solo owner/admin avisan o quitan. La página no se cachea ni la
guarda la PWA, y `espera` es un slug reservado.

**Verificar:** `supabase/tests/database/05_lista_espera.test.sql` (22 pruebas)
y `e2e/lista-espera.spec.ts`.

## 10. Cabeceras de seguridad

**Qué:** `proxy.ts` genera un _nonce_ por petición y la CSP
(`lib/security/csp.ts`): `script-src 'self' 'nonce-…' 'strict-dynamic'`,
`frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`,
`form-action 'self'`, `upgrade-insecure-requests` en producción.
`next.config.ts` añade HSTS (2 años, preload), `X-Content-Type-Options:
nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
`Permissions-Policy`, `X-Frame-Options: DENY` y
`Cross-Origin-Opener-Policy: same-origin`.

**Verificar:** e2e `publico.spec.ts` (cabeceras y ausencia de violaciones de
CSP en consola); `curl -I https://tu-dominio` o
[securityheaders.com](https://securityheaders.com).

## 11. Storage

**Qué:** bucket `privado` (privado, URLs firmadas) y `publico` (solo logos y
fotos, lectura pública). Las rutas empiezan por `<negocio_id>/`; las políticas
de `storage.objects` exigen ser owner/admin de ese negocio para escribir.
Límites de tamaño y tipos MIME por bucket.

**Verificar:** subir a `otro_negocio_id/x.png` con la sesión de A → error de
RLS.

## 12. Auditoría

**Qué:** triggers `SECURITY DEFINER` registran en `audit_log`: altas, bajas y
cambios de rol/estado de miembros; cancelaciones de citas; cambios de precio
(en citas y servicios); eliminación de clientes (solo el id, sin PII). Nadie
puede escribir en `audit_log` directamente. Owner/admin lo ven en
"Negocio".

**Verificar:** pgTAP (cancelación auditada; owner B no ve auditoría de A).

## 13. Logs y Sentry sin PII

**Qué:** `lib/logger.ts` y `lib/sentry-scrub.ts` limpian emails, teléfonos,
tokens y claves sensibles (`limpiarDatos`). Sentry con `sendDefaultPii:
false`, sin Session Replay, `includeLocalVariables: false`, `beforeSend` y
`beforeBreadcrumb` con limpieza, y túnel `/monitoring` (compatible con la CSP).

**Verificar:** `npm test -- privacidad sentry`.

## 14. Ley 1581 de 2012 (habeas data)

**Qué:** casilla de autorización obligatoria (sin marcar por defecto) en la
reserva, validada en cliente, servidor y BD (`CHECK` en `clientes`); se guarda
la fecha de la autorización. Plantilla de política en `/privacidad`. En la
ficha del cliente, owner/admin pueden **exportar** sus datos (JSON) y
**eliminarlos** (las citas quedan anonimizadas).

**Verificar:** e2e `reserva.spec.ts` (sin consentimiento no se reserva);
pgTAP (`consentimiento_requerido`).

## 15. Correos y cron

**Qué:** Resend con claves de idempotencia (`confirmacion-<cita>`,
`recordatorio-<cita>`). El cron `/api/cron/recordatorios` exige
`Authorization: Bearer $CRON_SECRET` (comparación en tiempo constante) y
reclama citas con `UPDATE … FOR UPDATE SKIP LOCKED`, así que dos ejecuciones
concurrentes no duplican envíos.

**Verificar:** `curl http://localhost:3000/api/cron/recordatorios` → 401;
con el header correcto → JSON `{reclamadas, enviadas, fallidas}`.

## 16. PWA

**Qué:** el service worker (Serwist) usa `NetworkOnly` para `/panel`,
`/reserva`, `/login`, `/auth`, `/api` y peticiones no-GET: datos privados
nunca quedan en caché offline. `proxy.ts` añade `Cache-Control: private,
no-store` al panel y a las páginas de token.

**Verificar:** DevTools → Application → Cache Storage: no hay entradas de
`/panel`.

## 17. Dependencias y CI

**Qué:** Dependabot semanal (npm y GitHub Actions); CI con lint, formato,
tipos, pruebas unitarias, `npm audit --omit=dev --audit-level=high`, pgTAP,
verificación de tipos generados y e2e. Permisos mínimos del workflow
(`contents: read`).

**Verificar:** pestaña Actions de cada PR.

## Reportar una vulnerabilidad

Escribe al equipo responsable (define un correo `security@` antes de
producción). No abras issues públicos con detalles de explotación.
