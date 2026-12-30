-- =============================================================================
-- Lista de espera: cuando un día está lleno, el cliente pide que le avisen si se
-- libera un turno. Al cancelarse o moverse una cita, se registra el "hueco" y se
-- avisa a los primeros de la lista que quepan; el primero que confirma, reserva.
-- =============================================================================

create type public.franja_dia as enum ('manana', 'tarde', 'cualquiera');
create type public.estado_espera as enum ('esperando', 'por_avisar', 'avisado', 'reservado', 'retirado');

-- -----------------------------------------------------------------------------
-- Tablas
-- -----------------------------------------------------------------------------
create table public.lista_espera (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  cliente_id uuid not null,
  servicio_id uuid not null,
  profesional_id uuid, -- null = cualquier profesional
  fecha date not null,
  franja public.franja_dia not null default 'cualquiera',
  estado public.estado_espera not null default 'esperando',
  avisado_en timestamptz,
  cita_id uuid references public.citas (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (cliente_id, negocio_id) references public.clientes (id, negocio_id) on delete cascade,
  foreign key (servicio_id, negocio_id) references public.servicios (id, negocio_id) on delete cascade,
  foreign key (profesional_id, negocio_id) references public.profesionales (id, negocio_id) on delete cascade
);

-- Un cliente no se apunta dos veces al mismo servicio el mismo día.
create unique index lista_espera_sin_duplicados
  on public.lista_espera (negocio_id, cliente_id, servicio_id, fecha)
  where estado in ('esperando', 'por_avisar', 'avisado');
create index lista_espera_negocio_fecha on public.lista_espera (negocio_id, fecha, estado);
create index lista_espera_cliente on public.lista_espera (cliente_id);

create trigger lista_espera_updated_at before update on public.lista_espera
  for each row execute function private.tg_set_updated_at();
create trigger lista_espera_negocio_inmutable before update of negocio_id on public.lista_espera
  for each row execute function private.tg_negocio_inmutable();

-- Tokens de los enlaces del cliente (ver, salir de la lista, tomar el turno).
-- Como en las citas: solo se guarda el SHA-256.
create table public.tokens_lista_espera (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  entrada_id uuid not null references public.lista_espera (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expira_en timestamptz not null,
  usado_en timestamptz,
  created_at timestamptz not null default now()
);
create index tokens_lista_espera_entrada on public.tokens_lista_espera (entrada_id);

-- Turnos liberados pendientes de procesar (los llena un trigger de citas).
create table public.huecos_liberados (
  id bigint generated always as identity primary key,
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  fecha date not null,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- RLS: el equipo ve la lista; owner/admin la gestionan. Altas solo por RPC.
-- -----------------------------------------------------------------------------
alter table public.lista_espera enable row level security;
alter table public.tokens_lista_espera enable row level security;
alter table public.huecos_liberados enable row level security;

revoke all on public.lista_espera, public.tokens_lista_espera, public.huecos_liberados from anon;
revoke all on public.tokens_lista_espera, public.huecos_liberados from authenticated;
revoke insert, truncate, references, trigger on public.lista_espera from authenticated;

create policy lista_espera_select on public.lista_espera
  for select to authenticated
  using (private.es_miembro(negocio_id));

create policy lista_espera_update on public.lista_espera
  for update to authenticated
  using (private.es_miembro(negocio_id, array['owner', 'admin']))
  with check (private.es_miembro(negocio_id, array['owner', 'admin']));

create policy lista_espera_delete on public.lista_espera
  for delete to authenticated
  using (private.es_miembro(negocio_id, array['owner', 'admin']));

-- -----------------------------------------------------------------------------
-- Trigger: una cita cancelada o movida libera su turno original.
-- -----------------------------------------------------------------------------
create function private.tg_cita_libera_hueco()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tz text;
begin
  if old.estado in ('pendiente', 'confirmada')
     and (new.estado = 'cancelada' or new.inicio is distinct from old.inicio) then
    select n.zona_horaria into v_tz from public.negocios n where n.id = old.negocio_id;
    insert into public.huecos_liberados (negocio_id, fecha)
    values (old.negocio_id, (old.inicio at time zone v_tz)::date);
  end if;
  return null;
end;
$$;

create trigger citas_libera_hueco
  after update of estado, inicio on public.citas
  for each row execute function private.tg_cita_libera_hueco();

-- ¿Hay un turno libre para esta entrada (servicio, profesional, día y franja)?
create function private.entrada_tiene_turno(p_entrada public.lista_espera)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.negocios n
     cross join lateral private.calcular_disponibilidad(
       n.id, p_entrada.servicio_id, p_entrada.profesional_id, p_entrada.fecha
     ) d
     where n.id = p_entrada.negocio_id
       and (
         p_entrada.franja = 'cualquiera'
         or (p_entrada.franja = 'manana' and extract(hour from d.slot_inicio at time zone n.zona_horaria) < 12)
         or (p_entrada.franja = 'tarde' and extract(hour from d.slot_inicio at time zone n.zona_horaria) >= 12)
       )
  );
$$;

-- Entrada (no vencida y activa) a partir del hash de un token válido.
create function private.entrada_de_token(p_token_hash text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select t.entrada_id
    from public.tokens_lista_espera t
   where t.token_hash = p_token_hash
     and t.usado_en is null
     and t.expira_en > now();
$$;

-- -----------------------------------------------------------------------------
-- Cliente: unirse a la lista (solo service_role, tras Turnstile + rate limit).
-- -----------------------------------------------------------------------------
create function public.unirse_lista_espera(
  p_slug text,
  p_servicio_id uuid,
  p_profesional_id uuid,
  p_fecha date,
  p_franja public.franja_dia,
  p_nombre text,
  p_telefono text,
  p_email text,
  p_acepta_tratamiento_datos boolean,
  p_token_hash text
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_neg public.negocios%rowtype;
  v_cliente_id uuid;
  v_entrada_id uuid;
  v_hoy date;
  v_email text := nullif(lower(trim(p_email)), '');
  v_nombre text := trim(p_nombre);
begin
  if p_acepta_tratamiento_datos is not true then
    raise exception 'consentimiento_requerido' using errcode = 'P0001';
  end if;
  if v_nombre is null or char_length(v_nombre) not between 2 and 120
     or p_telefono is null or p_telefono !~ '^\+[1-9][0-9]{7,14}$'
     or p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'datos_invalidos' using errcode = 'P0001';
  end if;

  select * into v_neg from public.negocios n where n.slug = p_slug and n.activo;
  if not found then
    raise exception 'negocio_no_encontrado' using errcode = 'P0001';
  end if;

  v_hoy := (now() at time zone v_neg.zona_horaria)::date;
  if p_fecha < v_hoy or p_fecha > v_hoy + 90 then
    raise exception 'fecha_invalida' using errcode = 'P0001';
  end if;

  -- El servicio debe estar activo y, si se eligió profesional, debe prestarlo.
  if not exists (
    select 1 from public.servicios s where s.id = p_servicio_id and s.negocio_id = v_neg.id and s.activo
  ) or (
    p_profesional_id is not null and not exists (
      select 1
        from public.profesional_servicios ps
        join public.profesionales p on p.id = ps.profesional_id and p.activo
       where ps.profesional_id = p_profesional_id and ps.servicio_id = p_servicio_id and ps.negocio_id = v_neg.id
    )
  ) then
    raise exception 'datos_invalidos' using errcode = 'P0001';
  end if;

  insert into public.clientes (negocio_id, nombre, telefono, email, acepto_tratamiento_datos, fecha_aceptacion)
  values (v_neg.id, v_nombre, p_telefono, v_email, true, now())
  on conflict (negocio_id, telefono) do update
    set email = coalesce(public.clientes.email, excluded.email),
        acepto_tratamiento_datos = true,
        fecha_aceptacion = now()
  returning id into v_cliente_id;

  -- Anti-abuso: máximo 3 solicitudes activas por cliente en el negocio.
  if (
    select count(*) from public.lista_espera e
     where e.cliente_id = v_cliente_id and e.estado in ('esperando', 'por_avisar', 'avisado') and e.fecha >= v_hoy
  ) >= 3 then
    raise exception 'limite_lista_espera' using errcode = 'P0001';
  end if;

  begin
    insert into public.lista_espera (negocio_id, cliente_id, servicio_id, profesional_id, fecha, franja)
    values (v_neg.id, v_cliente_id, p_servicio_id, p_profesional_id, p_fecha, coalesce(p_franja, 'cualquiera'))
    returning id into v_entrada_id;
  exception
    when unique_violation then
      raise exception 'ya_en_lista_espera' using errcode = 'P0001';
  end;

  insert into public.tokens_lista_espera (negocio_id, entrada_id, token_hash, expira_en)
  values (v_neg.id, v_entrada_id, p_token_hash,
          ((p_fecha + 1)::timestamp at time zone v_neg.zona_horaria));

  return v_entrada_id;
end;
$$;

-- Datos de una entrada para la página del enlace (sin datos de otros clientes).
create function public.obtener_lista_espera_por_token(p_token_hash text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'entrada_id', e.id,
    'fecha', e.fecha,
    'franja', e.franja,
    'estado', e.estado,
    'vencida', e.fecha < (now() at time zone n.zona_horaria)::date,
    'cliente_nombre', cl.nombre,
    'servicio', jsonb_build_object('id', s.id, 'nombre', s.nombre, 'duracion_min', s.duracion_min, 'precio_cop', s.precio_cop),
    'profesional', case when p.id is null then null else jsonb_build_object('id', p.id, 'nombre', p.nombre) end,
    'negocio', jsonb_build_object(
      'nombre', n.nombre, 'slug', n.slug, 'tipo', n.tipo, 'zona_horaria', n.zona_horaria,
      'telefono_whatsapp', n.telefono_whatsapp, 'direccion', n.direccion
    )
  )
  from public.lista_espera e
  join public.negocios n on n.id = e.negocio_id
  join public.clientes cl on cl.id = e.cliente_id
  join public.servicios s on s.id = e.servicio_id
  left join public.profesionales p on p.id = e.profesional_id
  where e.id = private.entrada_de_token(p_token_hash);
$$;

create function public.salir_lista_espera(p_token_hash text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid := private.entrada_de_token(p_token_hash);
begin
  if v_id is null then
    raise exception 'token_invalido' using errcode = 'P0001';
  end if;
  update public.lista_espera set estado = 'retirado'
   where id = v_id and estado in ('esperando', 'por_avisar', 'avisado');
  update public.tokens_lista_espera set usado_en = now() where entrada_id = v_id and usado_en is null;
end;
$$;

-- Tomar un turno liberado: reserva con los datos ya dados al unirse.
create function public.tomar_turno_lista_espera(
  p_token_hash text,
  p_inicio timestamptz,
  p_token_gestion_hash text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid := private.entrada_de_token(p_token_hash);
  v_e public.lista_espera%rowtype;
  v_neg public.negocios%rowtype;
  v_cl public.clientes%rowtype;
  v_cita jsonb;
begin
  if v_id is null then
    raise exception 'token_invalido' using errcode = 'P0001';
  end if;
  select * into v_e from public.lista_espera where id = v_id for update;
  if v_e.estado not in ('esperando', 'por_avisar', 'avisado') then
    raise exception 'token_invalido' using errcode = 'P0001';
  end if;
  select * into v_neg from public.negocios where id = v_e.negocio_id;
  if (p_inicio at time zone v_neg.zona_horaria)::date <> v_e.fecha then
    raise exception 'horario_no_disponible' using errcode = 'P0001';
  end if;
  select * into v_cl from public.clientes where id = v_e.cliente_id;

  -- Reutiliza la reserva pública: valida el turno y lo protege contra choques.
  v_cita := public.crear_reserva_publica(
    v_neg.slug, v_e.servicio_id, v_e.profesional_id, p_inicio,
    v_cl.nombre, v_cl.telefono, v_cl.email, 'Reservado desde la lista de espera.', true, p_token_gestion_hash
  );

  update public.lista_espera set estado = 'reservado', cita_id = (v_cita ->> 'cita_id')::uuid where id = v_id;
  update public.tokens_lista_espera set usado_en = now() where entrada_id = v_id and usado_en is null;
  return v_cita || jsonb_build_object('cliente_email', v_cl.email);
end;
$$;

-- -----------------------------------------------------------------------------
-- Procesar huecos: devuelve a quién avisar (los primeros que quepan, hasta 3
-- por hueco) y los deja en 'por_avisar'. Lo llaman el servidor y el cron.
-- -----------------------------------------------------------------------------
create function public.procesar_huecos_lista_espera(p_limite integer default 20)
returns table (
  entrada_id uuid,
  negocio_id uuid,
  negocio_nombre text,
  negocio_tipo public.tipo_negocio,
  negocio_zona_horaria text,
  fecha date,
  cliente_nombre text,
  cliente_email text,
  servicio_nombre text,
  profesional_nombre text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_huecos jsonb;
  v_hueco record;
  v_e public.lista_espera%rowtype;
  v_avisadas integer;
  v_total integer := 0;
begin
  -- Se toman (y borran) los huecos pendientes; varias ejecuciones a la vez no se pisan.
  with tomados as (
    delete from public.huecos_liberados h
     where h.id in (
       select h2.id from public.huecos_liberados h2 order by h2.id limit 50 for update skip locked
     )
    returning h.negocio_id, h.fecha
  )
  select coalesce(jsonb_agg(distinct jsonb_build_object('negocio_id', t.negocio_id, 'fecha', t.fecha)), '[]'::jsonb)
    into v_huecos
    from tomados t;

  for v_hueco in select * from jsonb_to_recordset(v_huecos) as x(negocio_id uuid, fecha date)
  loop
    v_avisadas := 0;
    for v_e in
      select e.* from public.lista_espera e
        join public.negocios n on n.id = e.negocio_id
       where e.negocio_id = v_hueco.negocio_id
         and e.fecha = v_hueco.fecha
         and e.estado = 'esperando'
         and e.fecha >= (now() at time zone n.zona_horaria)::date
       order by e.created_at
       for update of e skip locked
    loop
      exit when v_avisadas >= 3 or v_total >= p_limite;
      if private.entrada_tiene_turno(v_e) then
        update public.lista_espera set estado = 'por_avisar' where id = v_e.id;
        v_avisadas := v_avisadas + 1;
        v_total := v_total + 1;
        return query
          select v_e.id, n.id, n.nombre, n.tipo, n.zona_horaria, v_e.fecha, cl.nombre, cl.email, s.nombre, p.nombre
            from public.negocios n
            join public.clientes cl on cl.id = v_e.cliente_id
            join public.servicios s on s.id = v_e.servicio_id
            left join public.profesionales p on p.id = v_e.profesional_id
           where n.id = v_e.negocio_id;
      end if;
    end loop;
  end loop;
end;
$$;

-- Registra el token de un aviso y marca la entrada como avisada.
create function public.registrar_aviso_lista_espera(p_entrada_id uuid, p_token_hash text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_e public.lista_espera%rowtype;
  v_tz text;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'datos_invalidos' using errcode = 'P0001';
  end if;
  select * into v_e from public.lista_espera where id = p_entrada_id;
  if not found or v_e.estado not in ('esperando', 'por_avisar', 'avisado') then
    raise exception 'entrada_no_disponible' using errcode = 'P0001';
  end if;
  select n.zona_horaria into v_tz from public.negocios n where n.id = v_e.negocio_id;
  insert into public.tokens_lista_espera (negocio_id, entrada_id, token_hash, expira_en)
  values (v_e.negocio_id, v_e.id, p_token_hash, ((v_e.fecha + 1)::timestamp at time zone v_tz));
  update public.lista_espera set estado = 'avisado', avisado_en = now() where id = v_e.id;
end;
$$;

-- Panel: owner/admin generan un enlace para avisar por WhatsApp.
create function public.crear_aviso_lista_espera_panel(p_entrada_id uuid, p_token_hash text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_negocio uuid;
begin
  select e.negocio_id into v_negocio from public.lista_espera e where e.id = p_entrada_id;
  if v_negocio is null or not private.es_miembro(v_negocio, array['owner', 'admin']) then
    raise exception 'no_autorizado' using errcode = '42501';
  end if;
  perform public.registrar_aviso_lista_espera(p_entrada_id, p_token_hash);
end;
$$;

-- -----------------------------------------------------------------------------
-- Permisos
-- -----------------------------------------------------------------------------
revoke execute on function
  private.tg_cita_libera_hueco(),
  private.entrada_tiene_turno(public.lista_espera),
  private.entrada_de_token(text)
from public, anon, authenticated;

revoke execute on function
  public.unirse_lista_espera(text, uuid, uuid, date, public.franja_dia, text, text, text, boolean, text),
  public.obtener_lista_espera_por_token(text),
  public.salir_lista_espera(text),
  public.tomar_turno_lista_espera(text, timestamptz, text),
  public.procesar_huecos_lista_espera(integer),
  public.registrar_aviso_lista_espera(uuid, text),
  public.crear_aviso_lista_espera_panel(uuid, text)
from public, anon, authenticated;

grant execute on function
  public.unirse_lista_espera(text, uuid, uuid, date, public.franja_dia, text, text, text, boolean, text),
  public.obtener_lista_espera_por_token(text),
  public.salir_lista_espera(text),
  public.tomar_turno_lista_espera(text, timestamptz, text),
  public.procesar_huecos_lista_espera(integer),
  public.registrar_aviso_lista_espera(uuid, text)
to service_role;

grant execute on function public.crear_aviso_lista_espera_panel(uuid, text) to authenticated;
