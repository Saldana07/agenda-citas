-- =============================================================================
-- Esquema base: extensiones, tipos, tablas, restricciones e índices.
-- Todas las fechas/horas absolutas se guardan en timestamptz (UTC).
-- =============================================================================

create extension if not exists btree_gist with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- Esquema privado para funciones auxiliares (no expuesto por la API de datos).
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.rol_miembro as enum ('owner', 'admin', 'staff');
create type public.estado_cita as enum ('pendiente', 'confirmada', 'cancelada', 'completada', 'no_asistio');
create type public.origen_cita as enum ('publico', 'panel');
-- Rango de horas del día (para impedir horarios laborales superpuestos).
create type public.rango_hora as range (subtype = time);

-- -----------------------------------------------------------------------------
-- Funciones de trigger genéricas
-- -----------------------------------------------------------------------------
create or replace function private.tg_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Impide mover una fila de un negocio a otro.
create or replace function private.tg_negocio_inmutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.negocio_id is distinct from old.negocio_id then
    raise exception 'negocio_id no se puede modificar' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- negocios
-- -----------------------------------------------------------------------------
create table public.negocios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 2 and 120),
  slug text not null unique
    check (char_length(slug) between 3 and 60)
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
    check (slug not in (
      'panel', 'reserva', 'api', 'login', 'auth', 'privacidad', 'terminos', 'admin',
      'offline', 'invitacion', 'registro', 'serwist', 'onboarding', 'monitoring'
    )),
  zona_horaria text not null default 'America/Bogota',
  telefono_whatsapp text check (telefono_whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
  direccion text check (char_length(direccion) <= 300),
  logo_url text check (char_length(logo_url) <= 1000),
  politica_cancelacion_horas integer not null default 24
    check (politica_cancelacion_horas between 0 and 720),
  antelacion_minima_min integer not null default 60
    check (antelacion_minima_min between 0 and 10080),
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function private.tg_validar_zona_horaria()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.zona_horaria) then
    raise exception 'Zona horaria inválida: %', new.zona_horaria using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger negocios_validar_zona
  before insert or update of zona_horaria on public.negocios
  for each row execute function private.tg_validar_zona_horaria();

-- -----------------------------------------------------------------------------
-- miembros
-- -----------------------------------------------------------------------------
create table public.miembros (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  rol public.rol_miembro not null default 'staff',
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, negocio_id),
  unique (id, negocio_id)
);
create index miembros_negocio_id_idx on public.miembros (negocio_id);

-- -----------------------------------------------------------------------------
-- invitaciones (gestión de miembros)
-- -----------------------------------------------------------------------------
create table public.invitaciones (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  email text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  rol public.rol_miembro not null check (rol <> 'owner'),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expira_en timestamptz not null,
  aceptada_en timestamptz,
  invitado_por uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index invitaciones_negocio_id_idx on public.invitaciones (negocio_id);
create unique index invitaciones_pendiente_unica
  on public.invitaciones (negocio_id, email) where aceptada_en is null;

-- -----------------------------------------------------------------------------
-- profesionales
-- -----------------------------------------------------------------------------
create table public.profesionales (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  miembro_id uuid unique,
  nombre text not null check (char_length(nombre) between 2 and 120),
  foto_url text check (char_length(foto_url) <= 1000),
  bio text check (char_length(bio) <= 1000),
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, negocio_id),
  -- El miembro vinculado debe pertenecer al mismo negocio.
  foreign key (miembro_id, negocio_id) references public.miembros (id, negocio_id)
    on delete set null (miembro_id)
);
create index profesionales_negocio_id_idx on public.profesionales (negocio_id);

-- -----------------------------------------------------------------------------
-- servicios
-- -----------------------------------------------------------------------------
create table public.servicios (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  nombre text not null check (char_length(nombre) between 2 and 120),
  descripcion text check (char_length(descripcion) <= 1000),
  duracion_min integer not null check (duracion_min > 0 and duracion_min <= 720),
  precio_cop integer not null check (precio_cop >= 0),
  buffer_min integer not null default 0 check (buffer_min >= 0 and buffer_min <= 240),
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, negocio_id)
);
create index servicios_negocio_id_idx on public.servicios (negocio_id);

-- -----------------------------------------------------------------------------
-- profesional_servicios (PK compuesta; negocio_id para RLS y coherencia)
-- -----------------------------------------------------------------------------
create table public.profesional_servicios (
  profesional_id uuid not null,
  servicio_id uuid not null,
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (profesional_id, servicio_id),
  foreign key (profesional_id, negocio_id) references public.profesionales (id, negocio_id) on delete cascade,
  foreign key (servicio_id, negocio_id) references public.servicios (id, negocio_id) on delete cascade
);
create index profesional_servicios_negocio_id_idx on public.profesional_servicios (negocio_id);
create index profesional_servicios_servicio_id_idx on public.profesional_servicios (servicio_id);

-- -----------------------------------------------------------------------------
-- horarios_laborales (dia_semana: 0 = domingo ... 6 = sábado, hora local del negocio)
-- -----------------------------------------------------------------------------
create table public.horarios_laborales (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  profesional_id uuid not null,
  dia_semana smallint not null check (dia_semana between 0 and 6),
  hora_inicio time not null,
  hora_fin time not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (hora_fin > hora_inicio),
  foreign key (profesional_id, negocio_id) references public.profesionales (id, negocio_id) on delete cascade,
  constraint horarios_sin_cruces exclude using gist (
    profesional_id with =,
    dia_semana with =,
    public.rango_hora(hora_inicio, hora_fin) with &&
  )
);
create index horarios_laborales_negocio_id_idx on public.horarios_laborales (negocio_id);

-- -----------------------------------------------------------------------------
-- bloqueos (vacaciones, almuerzo, etc.)
-- -----------------------------------------------------------------------------
create table public.bloqueos (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  profesional_id uuid not null,
  inicio timestamptz not null,
  fin timestamptz not null,
  motivo text check (char_length(motivo) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (fin > inicio),
  foreign key (profesional_id, negocio_id) references public.profesionales (id, negocio_id) on delete cascade
);
create index bloqueos_negocio_id_idx on public.bloqueos (negocio_id);
create index bloqueos_profesional_rango_idx on public.bloqueos using gist (profesional_id, tstzrange(inicio, fin));

-- -----------------------------------------------------------------------------
-- clientes
-- -----------------------------------------------------------------------------
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  nombre text not null check (char_length(nombre) between 2 and 120),
  telefono text not null check (telefono ~ '^\+[1-9][0-9]{7,14}$'),
  email text check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  notas text check (char_length(notas) <= 2000),
  alergias text check (char_length(alergias) <= 1000),
  acepto_tratamiento_datos boolean not null default false,
  fecha_aceptacion timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not acepto_tratamiento_datos or fecha_aceptacion is not null),
  unique (negocio_id, telefono),
  unique (id, negocio_id)
);

-- -----------------------------------------------------------------------------
-- citas
-- ocupado_hasta = fin + buffer del servicio. El constraint de exclusión usa
-- [inicio, ocupado_hasta), que es más estricto que [inicio, fin) e incluye el
-- tiempo de limpieza/preparación (ver docs/decisiones.md).
-- -----------------------------------------------------------------------------
create table public.citas (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  profesional_id uuid not null,
  cliente_id uuid,
  servicio_id uuid not null,
  inicio timestamptz not null,
  fin timestamptz not null,
  ocupado_hasta timestamptz not null,
  estado public.estado_cita not null default 'pendiente',
  precio_cop integer not null check (precio_cop >= 0),
  notas text check (char_length(notas) <= 1000),
  origen public.origen_cita not null default 'panel',
  cancelada_en timestamptz,
  recordatorio_enviado_en timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (fin > inicio),
  check (ocupado_hasta >= fin),
  unique (id, negocio_id),
  foreign key (profesional_id, negocio_id) references public.profesionales (id, negocio_id) on delete restrict,
  -- Al eliminar un cliente (habeas data) la cita queda anónima.
  foreign key (cliente_id, negocio_id) references public.clientes (id, negocio_id) on delete set null (cliente_id),
  foreign key (servicio_id, negocio_id) references public.servicios (id, negocio_id) on delete restrict,
  constraint citas_sin_cruces exclude using gist (
    profesional_id with =,
    tstzrange(inicio, ocupado_hasta) with &&
  ) where (estado not in ('cancelada'))
);
create index citas_negocio_inicio_idx on public.citas (negocio_id, inicio);
create index citas_cliente_id_idx on public.citas (cliente_id);
create index citas_servicio_id_idx on public.citas (servicio_id);
create index citas_recordatorio_idx on public.citas (inicio)
  where recordatorio_enviado_en is null and estado in ('pendiente', 'confirmada');

-- Calcula fin, ocupado_hasta y precio SIEMPRE desde la base de datos.
create or replace function private.tg_citas_calcular()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_duracion integer;
  v_buffer integer;
  v_precio integer;
  v_recalcular boolean;
begin
  v_recalcular := tg_op = 'INSERT'
    or new.servicio_id is distinct from old.servicio_id
    or new.inicio is distinct from old.inicio
    or new.profesional_id is distinct from old.profesional_id;

  if v_recalcular then
    select s.duracion_min, s.buffer_min, s.precio_cop
      into v_duracion, v_buffer, v_precio
      from public.servicios s
     where s.id = new.servicio_id and s.negocio_id = new.negocio_id;
    if not found then
      raise exception 'Servicio no válido para este negocio' using errcode = '23503';
    end if;

    if not exists (
      select 1 from public.profesional_servicios ps
       where ps.profesional_id = new.profesional_id and ps.servicio_id = new.servicio_id
    ) then
      raise exception 'El profesional no presta este servicio' using errcode = '23514';
    end if;

    new.fin := new.inicio + make_interval(mins => v_duracion);
    new.ocupado_hasta := new.fin + make_interval(mins => v_buffer);
  else
    new.fin := old.fin;
    new.ocupado_hasta := old.ocupado_hasta;
  end if;

  -- El precio nunca viene del cliente: se toma del servicio al crear o al cambiarlo.
  if tg_op = 'INSERT' or new.servicio_id is distinct from old.servicio_id then
    new.precio_cop := v_precio;
  else
    new.precio_cop := old.precio_cop;
  end if;

  if new.estado = 'cancelada' and (tg_op = 'INSERT' or old.estado <> 'cancelada') then
    new.cancelada_en := now();
  end if;

  -- Si se reprograma, el recordatorio debe volver a enviarse.
  if tg_op = 'UPDATE' and new.inicio is distinct from old.inicio then
    new.recordatorio_enviado_en := null;
  end if;

  return new;
end;
$$;

create trigger citas_calcular
  before insert or update on public.citas
  for each row execute function private.tg_citas_calcular();

-- -----------------------------------------------------------------------------
-- tokens_gestion_cita (solo hash SHA-256 en hex; nunca el token)
-- -----------------------------------------------------------------------------
create table public.tokens_gestion_cita (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  cita_id uuid not null,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expira_en timestamptz not null,
  usado_en timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (cita_id, negocio_id) references public.citas (id, negocio_id) on delete cascade
);
create index tokens_gestion_cita_negocio_id_idx on public.tokens_gestion_cita (negocio_id);
create index tokens_gestion_cita_cita_id_idx on public.tokens_gestion_cita (cita_id);

-- -----------------------------------------------------------------------------
-- audit_log (solo inserción, vía triggers SECURITY DEFINER)
-- -----------------------------------------------------------------------------
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  actor_id uuid,
  accion text not null,
  entidad text not null,
  entidad_id uuid,
  datos jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_negocio_fecha_idx on public.audit_log (negocio_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Triggers updated_at y negocio_id inmutable
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'negocios', 'miembros', 'invitaciones', 'profesionales', 'servicios',
    'profesional_servicios', 'horarios_laborales', 'bloqueos', 'clientes',
    'citas', 'tokens_gestion_cita'
  ] loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.tg_set_updated_at()',
      t || '_updated_at', t
    );
  end loop;

  foreach t in array array[
    'miembros', 'invitaciones', 'profesionales', 'servicios', 'profesional_servicios',
    'horarios_laborales', 'bloqueos', 'clientes', 'citas', 'tokens_gestion_cita'
  ] loop
    execute format(
      'create trigger %I before update of negocio_id on public.%I for each row execute function private.tg_negocio_inmutable()',
      t || '_negocio_inmutable', t
    );
  end loop;
end;
$$;

-- Nunca puede quedar un negocio sin al menos un owner activo.
create or replace function private.tg_proteger_ultimo_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.rol = 'owner' and old.activo
     and (tg_op = 'DELETE' or new.rol <> 'owner' or not new.activo)
     -- Permitir el borrado en cascada cuando se elimina el negocio completo.
     and exists (select 1 from public.negocios n where n.id = old.negocio_id)
     and not exists (
       select 1 from public.miembros m
        where m.negocio_id = old.negocio_id and m.rol = 'owner' and m.activo and m.id <> old.id
     ) then
    raise exception 'El negocio debe tener al menos un owner activo' using errcode = '23514';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger miembros_proteger_ultimo_owner
  before update or delete on public.miembros
  for each row execute function private.tg_proteger_ultimo_owner();
