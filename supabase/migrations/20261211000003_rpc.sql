-- =============================================================================
-- Funciones RPC. Todas SECURITY DEFINER con search_path vacío y permisos mínimos.
--
-- Lectura pública (anon):   obtener_negocio_publico, obtener_disponibilidad
-- Escritura pública:        solo service_role (el servidor Next.js las invoca
--                           DESPUÉS de verificar Turnstile y rate limiting, para
--                           que nadie pueda saltarse esas protecciones llamando
--                           a PostgREST directamente con la anon key).
-- Equipo (authenticated):   crear_negocio, aceptar_invitacion
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Errores de negocio: se lanzan con errcode P0001 y un mensaje en snake_case
-- que el servidor traduce a un texto amable.
-- -----------------------------------------------------------------------------

-- -----------------------------------------------------------------------------
-- Núcleo del cálculo de disponibilidad (privado). Debe mantenerse equivalente
-- a lib/disponibilidad.ts (mismas reglas, probadas en ambos lados).
--   * Slots cada 15 min desde el inicio de cada franja laboral.
--   * [inicio, inicio + duración) debe caber dentro de la franja.
--   * [inicio, inicio + duración + buffer) no puede cruzarse con citas
--     (su [inicio, ocupado_hasta)) ni con bloqueos.
--   * inicio >= now() + antelación mínima del negocio.
-- -----------------------------------------------------------------------------
create or replace function private.calcular_disponibilidad(
  p_negocio_id uuid,
  p_servicio_id uuid,
  p_profesional_id uuid,
  p_fecha date,
  p_excluir_cita_id uuid default null
)
returns table (slot_inicio timestamptz, slot_fin timestamptz, slot_profesional_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz text;
  v_antelacion integer;
  v_duracion integer;
  v_buffer integer;
  v_hoy date;
begin
  select n.zona_horaria, n.antelacion_minima_min
    into v_tz, v_antelacion
    from public.negocios n
   where n.id = p_negocio_id and n.activo;
  if not found then
    return;
  end if;

  select s.duracion_min, s.buffer_min
    into v_duracion, v_buffer
    from public.servicios s
   where s.id = p_servicio_id and s.negocio_id = p_negocio_id and s.activo;
  if not found then
    return;
  end if;

  v_hoy := (now() at time zone v_tz)::date;
  if p_fecha is null or p_fecha < v_hoy or p_fecha > v_hoy + 90 then
    return;
  end if;

  return query
  with profs as (
    select p.id
      from public.profesionales p
      join public.profesional_servicios ps
        on ps.profesional_id = p.id and ps.servicio_id = p_servicio_id
     where p.negocio_id = p_negocio_id
       and p.activo
       and (p_profesional_id is null or p.id = p_profesional_id)
  ),
  candidatos as (
    select h.profesional_id as prof_id, gs as ini
      from public.horarios_laborales h
      join profs on profs.id = h.profesional_id
     cross join lateral generate_series(
       (p_fecha + h.hora_inicio) at time zone v_tz,
       ((p_fecha + h.hora_fin) at time zone v_tz) - make_interval(mins => v_duracion),
       interval '15 minutes'
     ) as gs
     where h.dia_semana = extract(dow from p_fecha)::smallint
  )
  select c.ini,
         c.ini + make_interval(mins => v_duracion),
         c.prof_id
    from candidatos c
   where c.ini >= now() + make_interval(mins => v_antelacion)
     and not exists (
       select 1 from public.citas ci
        where ci.profesional_id = c.prof_id
          and ci.estado <> 'cancelada'
          and (p_excluir_cita_id is null or ci.id <> p_excluir_cita_id)
          and tstzrange(ci.inicio, ci.ocupado_hasta)
              && tstzrange(c.ini, c.ini + make_interval(mins => v_duracion + v_buffer))
     )
     and not exists (
       select 1 from public.bloqueos b
        where b.profesional_id = c.prof_id
          and tstzrange(b.inicio, b.fin)
              && tstzrange(c.ini, c.ini + make_interval(mins => v_duracion + v_buffer))
     )
   order by c.ini, c.prof_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- obtener_negocio_publico: solo datos públicos.
-- -----------------------------------------------------------------------------
create or replace function public.obtener_negocio_publico(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'negocio', jsonb_build_object(
      'id', n.id,
      'nombre', n.nombre,
      'slug', n.slug,
      'zona_horaria', n.zona_horaria,
      'telefono_whatsapp', n.telefono_whatsapp,
      'direccion', n.direccion,
      'logo_url', n.logo_url,
      'politica_cancelacion_horas', n.politica_cancelacion_horas
    ),
    'servicios', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', s.id, 'nombre', s.nombre, 'descripcion', s.descripcion,
               'duracion_min', s.duracion_min, 'precio_cop', s.precio_cop
             ) order by s.nombre)
        from public.servicios s
       where s.negocio_id = n.id and s.activo
    ), '[]'::jsonb),
    'profesionales', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'nombre', p.nombre, 'foto_url', p.foto_url, 'bio', p.bio,
               'servicio_ids', coalesce((
                 select jsonb_agg(ps.servicio_id)
                   from public.profesional_servicios ps
                   join public.servicios s2 on s2.id = ps.servicio_id and s2.activo
                  where ps.profesional_id = p.id
               ), '[]'::jsonb)
             ) order by p.nombre)
        from public.profesionales p
       where p.negocio_id = n.id and p.activo
    ), '[]'::jsonb)
  )
  from public.negocios n
  where n.slug = p_slug and n.activo;
$$;

-- -----------------------------------------------------------------------------
-- obtener_disponibilidad: SOLO horarios libres (sin datos de otros clientes).
-- -----------------------------------------------------------------------------
create or replace function public.obtener_disponibilidad(
  p_slug text,
  p_servicio_id uuid,
  p_profesional_id uuid,
  p_fecha date
)
returns table (inicio timestamptz, fin timestamptz, profesional_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select d.slot_inicio, d.slot_fin, d.slot_profesional_id
    from public.negocios n
   cross join lateral private.calcular_disponibilidad(n.id, p_servicio_id, p_profesional_id, p_fecha) d
   where n.slug = p_slug and n.activo;
$$;

-- -----------------------------------------------------------------------------
-- crear_reserva_publica: valida todo y crea/reutiliza el cliente y la cita en
-- una sola transacción. Recibe el HASH del token de gestión (el token en claro
-- solo existe en el servidor Next.js y en el correo del cliente).
-- -----------------------------------------------------------------------------
create or replace function public.crear_reserva_publica(
  p_slug text,
  p_servicio_id uuid,
  p_profesional_id uuid,
  p_inicio timestamptz,
  p_nombre text,
  p_telefono text,
  p_email text,
  p_notas text,
  p_acepta_tratamiento_datos boolean,
  p_token_hash text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_neg public.negocios%rowtype;
  v_prof_id uuid;
  v_cliente_id uuid;
  v_cita public.citas%rowtype;
  v_fecha date;
  v_email text := nullif(lower(trim(p_email)), '');
  v_nombre text := trim(p_nombre);
begin
  if p_acepta_tratamiento_datos is not true then
    raise exception 'consentimiento_requerido' using errcode = 'P0001';
  end if;
  if v_nombre is null or char_length(v_nombre) not between 2 and 120 then
    raise exception 'datos_invalidos' using errcode = 'P0001';
  end if;
  if p_telefono is null or p_telefono !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'datos_invalidos' using errcode = 'P0001';
  end if;
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'datos_invalidos' using errcode = 'P0001';
  end if;

  select * into v_neg from public.negocios n where n.slug = p_slug and n.activo;
  if not found then
    raise exception 'negocio_no_encontrado' using errcode = 'P0001';
  end if;

  v_fecha := (p_inicio at time zone v_neg.zona_horaria)::date;

  -- El horario solicitado debe estar en la disponibilidad calculada en el servidor.
  -- Si se pidió "cualquiera", se asigna el profesional con menos citas ese día.
  select d.slot_profesional_id
    into v_prof_id
    from private.calcular_disponibilidad(v_neg.id, p_servicio_id, p_profesional_id, v_fecha) d
   where d.slot_inicio = p_inicio
   order by (
     select count(*) from public.citas c
      where c.profesional_id = d.slot_profesional_id
        and c.estado <> 'cancelada'
        and (c.inicio at time zone v_neg.zona_horaria)::date = v_fecha
   ), d.slot_profesional_id
   limit 1;

  if v_prof_id is null then
    raise exception 'horario_no_disponible' using errcode = 'P0001';
  end if;

  -- Crear o reutilizar el cliente. Desde el formulario público NUNCA se
  -- sobrescriben datos existentes (solo se completa el email si faltaba).
  insert into public.clientes (negocio_id, nombre, telefono, email, acepto_tratamiento_datos, fecha_aceptacion)
  values (v_neg.id, v_nombre, p_telefono, v_email, true, now())
  on conflict (negocio_id, telefono) do update
    set email = coalesce(public.clientes.email, excluded.email),
        acepto_tratamiento_datos = true,
        fecha_aceptacion = now()
  returning id into v_cliente_id;

  begin
    insert into public.citas (negocio_id, profesional_id, cliente_id, servicio_id, inicio, fin, ocupado_hasta, precio_cop, notas, origen, estado)
    values (v_neg.id, v_prof_id, v_cliente_id, p_servicio_id, p_inicio, p_inicio, p_inicio, 0,
            nullif(left(trim(p_notas), 1000), ''), 'publico', 'pendiente')
    returning * into v_cita;
  exception
    when exclusion_violation then
      raise exception 'horario_no_disponible' using errcode = 'P0001';
  end;

  insert into public.tokens_gestion_cita (negocio_id, cita_id, token_hash, expira_en)
  values (v_neg.id, v_cita.id, p_token_hash, v_cita.inicio);

  return jsonb_build_object(
    'cita_id', v_cita.id,
    'inicio', v_cita.inicio,
    'fin', v_cita.fin,
    'precio_cop', v_cita.precio_cop,
    'profesional_id', v_cita.profesional_id
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Gestión de cita por token (cliente final).
-- -----------------------------------------------------------------------------
create or replace function private.cita_de_token(p_token_hash text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select t.cita_id
    from public.tokens_gestion_cita t
   where t.token_hash = p_token_hash
     and t.usado_en is null
     and t.expira_en > now();
$$;

create or replace function public.obtener_cita_por_token(p_token_hash text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'cita_id', c.id,
    'inicio', c.inicio,
    'fin', c.fin,
    'estado', c.estado,
    'precio_cop', c.precio_cop,
    'servicio', jsonb_build_object('id', s.id, 'nombre', s.nombre, 'duracion_min', s.duracion_min),
    'profesional', jsonb_build_object('id', p.id, 'nombre', p.nombre),
    'cliente_nombre', cl.nombre,
    'negocio', jsonb_build_object(
      'nombre', n.nombre, 'slug', n.slug, 'zona_horaria', n.zona_horaria,
      'telefono_whatsapp', n.telefono_whatsapp, 'direccion', n.direccion,
      'politica_cancelacion_horas', n.politica_cancelacion_horas
    ),
    'puede_modificar', (
      c.estado in ('pendiente', 'confirmada')
      and now() <= c.inicio - make_interval(hours => n.politica_cancelacion_horas)
    )
  )
  from public.citas c
  join public.negocios n on n.id = c.negocio_id
  join public.servicios s on s.id = c.servicio_id
  join public.profesionales p on p.id = c.profesional_id
  left join public.clientes cl on cl.id = c.cliente_id
  where c.id = private.cita_de_token(p_token_hash);
$$;

create or replace function public.cancelar_cita_por_token(p_token_hash text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_cita_id uuid;
  v_cita public.citas%rowtype;
  v_politica integer;
begin
  v_cita_id := private.cita_de_token(p_token_hash);
  if v_cita_id is null then
    raise exception 'token_invalido' using errcode = 'P0001';
  end if;

  select c.* into v_cita from public.citas c where c.id = v_cita_id for update;
  select n.politica_cancelacion_horas into v_politica from public.negocios n where n.id = v_cita.negocio_id;

  if v_cita.estado not in ('pendiente', 'confirmada') then
    raise exception 'cita_no_modificable' using errcode = 'P0001';
  end if;
  if now() > v_cita.inicio - make_interval(hours => v_politica) then
    raise exception 'fuera_de_politica' using errcode = 'P0001';
  end if;

  update public.citas set estado = 'cancelada' where id = v_cita_id;
  -- Un solo uso: se invalidan todos los tokens de la cita.
  update public.tokens_gestion_cita set usado_en = now() where cita_id = v_cita_id and usado_en is null;

  return jsonb_build_object('cita_id', v_cita_id, 'estado', 'cancelada');
end;
$$;

create or replace function public.reprogramar_cita_por_token(
  p_token_hash text,
  p_nuevo_inicio timestamptz,
  p_nuevo_token_hash text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_cita_id uuid;
  v_cita public.citas%rowtype;
  v_neg public.negocios%rowtype;
begin
  if p_nuevo_token_hash is null or p_nuevo_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'datos_invalidos' using errcode = 'P0001';
  end if;

  v_cita_id := private.cita_de_token(p_token_hash);
  if v_cita_id is null then
    raise exception 'token_invalido' using errcode = 'P0001';
  end if;

  select c.* into v_cita from public.citas c where c.id = v_cita_id for update;
  select n.* into v_neg from public.negocios n where n.id = v_cita.negocio_id;

  if v_cita.estado not in ('pendiente', 'confirmada') then
    raise exception 'cita_no_modificable' using errcode = 'P0001';
  end if;
  if now() > v_cita.inicio - make_interval(hours => v_neg.politica_cancelacion_horas) then
    raise exception 'fuera_de_politica' using errcode = 'P0001';
  end if;

  -- Mismo profesional y servicio; la propia cita no cuenta como ocupación.
  if not exists (
    select 1
      from private.calcular_disponibilidad(
        v_neg.id, v_cita.servicio_id, v_cita.profesional_id,
        (p_nuevo_inicio at time zone v_neg.zona_horaria)::date, v_cita.id
      ) d
     where d.slot_inicio = p_nuevo_inicio
  ) then
    raise exception 'horario_no_disponible' using errcode = 'P0001';
  end if;

  begin
    update public.citas set inicio = p_nuevo_inicio, estado = 'pendiente'
     where id = v_cita_id
     returning * into v_cita;
  exception
    when exclusion_violation then
      raise exception 'horario_no_disponible' using errcode = 'P0001';
  end;

  update public.tokens_gestion_cita set usado_en = now() where cita_id = v_cita_id and usado_en is null;
  insert into public.tokens_gestion_cita (negocio_id, cita_id, token_hash, expira_en)
  values (v_cita.negocio_id, v_cita_id, p_nuevo_token_hash, v_cita.inicio);

  return jsonb_build_object('cita_id', v_cita_id, 'inicio', v_cita.inicio, 'fin', v_cita.fin);
end;
$$;

-- -----------------------------------------------------------------------------
-- Onboarding: crea el negocio y deja al usuario como owner (atómico).
-- -----------------------------------------------------------------------------
create or replace function public.crear_negocio(
  p_nombre text,
  p_slug text,
  p_telefono_whatsapp text default null,
  p_zona_horaria text default 'America/Bogota'
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'no_autenticado' using errcode = '42501';
  end if;
  -- Límite anti-abuso.
  if (select count(*) from public.miembros m where m.user_id = v_uid and m.rol = 'owner') >= 5 then
    raise exception 'limite_negocios' using errcode = 'P0001';
  end if;

  begin
    insert into public.negocios (nombre, slug, telefono_whatsapp, zona_horaria)
    values (trim(p_nombre), lower(trim(p_slug)), nullif(trim(p_telefono_whatsapp), ''), coalesce(p_zona_horaria, 'America/Bogota'))
    returning id into v_id;
  exception
    when unique_violation then
      raise exception 'slug_en_uso' using errcode = 'P0001';
  end;

  insert into public.miembros (user_id, negocio_id, rol) values (v_uid, v_id, 'owner');
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Aceptar invitación: el email de la sesión debe coincidir con el invitado.
-- -----------------------------------------------------------------------------
create or replace function public.aceptar_invitacion(p_token_hash text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text := lower((select auth.jwt()) ->> 'email');
  v_inv public.invitaciones%rowtype;
begin
  if v_uid is null then
    raise exception 'no_autenticado' using errcode = '42501';
  end if;

  select i.* into v_inv
    from public.invitaciones i
   where i.token_hash = p_token_hash
     and i.aceptada_en is null
     and i.expira_en > now()
   for update;

  if not found or v_inv.email <> v_email then
    raise exception 'invitacion_invalida' using errcode = 'P0001';
  end if;

  insert into public.miembros (user_id, negocio_id, rol)
  values (v_uid, v_inv.negocio_id, v_inv.rol)
  on conflict (user_id, negocio_id) do update set rol = excluded.rol, activo = true
  where public.miembros.rol <> 'owner';

  update public.invitaciones set aceptada_en = now() where id = v_inv.id;
  return v_inv.negocio_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Recordatorios (cron, solo service_role). Reclamo atómico e idempotente.
-- -----------------------------------------------------------------------------
create or replace function public.reclamar_recordatorios(p_desde timestamptz, p_hasta timestamptz, p_limite integer default 50)
returns table (
  cita_id uuid,
  inicio timestamptz,
  cliente_nombre text,
  cliente_email text,
  servicio_nombre text,
  profesional_nombre text,
  negocio_nombre text,
  negocio_zona_horaria text,
  negocio_direccion text
)
language sql
volatile
security definer
set search_path = ''
as $$
  with reclamadas as (
    update public.citas c
       set recordatorio_enviado_en = now()
     where c.id in (
       select c2.id
         from public.citas c2
         join public.clientes cl2 on cl2.id = c2.cliente_id
        where c2.estado in ('pendiente', 'confirmada')
          and c2.recordatorio_enviado_en is null
          and c2.inicio >= p_desde
          and c2.inicio < p_hasta
          and cl2.email is not null
        order by c2.inicio
        limit least(greatest(p_limite, 1), 200)
        for update of c2 skip locked
     )
    returning c.id, c.inicio, c.cliente_id, c.servicio_id, c.profesional_id, c.negocio_id
  )
  select r.id, r.inicio, cl.nombre, cl.email, s.nombre, p.nombre, n.nombre, n.zona_horaria, n.direccion
    from reclamadas r
    join public.clientes cl on cl.id = r.cliente_id
    join public.servicios s on s.id = r.servicio_id
    join public.profesionales p on p.id = r.profesional_id
    join public.negocios n on n.id = r.negocio_id;
$$;

create or replace function public.liberar_recordatorio(p_cita_id uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.citas set recordatorio_enviado_en = null where id = p_cita_id;
$$;

create or replace function public.registrar_token_gestion(p_cita_id uuid, p_token_hash text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'datos_invalidos' using errcode = 'P0001';
  end if;
  insert into public.tokens_gestion_cita (negocio_id, cita_id, token_hash, expira_en)
  select c.negocio_id, c.id, p_token_hash, c.inicio
    from public.citas c
   where c.id = p_cita_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Panel: nuevo enlace de gestión para una cita (p. ej. para enviarlo por
-- WhatsApp). Mismas reglas que editar la cita: owner/admin o el staff dueño.
-- -----------------------------------------------------------------------------
create or replace function public.crear_token_gestion_panel(p_cita_id uuid, p_token_hash text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_cita public.citas%rowtype;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'datos_invalidos' using errcode = 'P0001';
  end if;
  select c.* into v_cita from public.citas c where c.id = p_cita_id;
  if not found or not (
    private.es_miembro(v_cita.negocio_id, array['owner', 'admin'])
    or (private.es_miembro(v_cita.negocio_id, array['staff']) and private.es_profesional_propio(v_cita.profesional_id))
  ) then
    raise exception 'no_autorizado' using errcode = '42501';
  end if;
  if v_cita.estado not in ('pendiente', 'confirmada') or v_cita.inicio <= now() then
    raise exception 'cita_no_modificable' using errcode = 'P0001';
  end if;
  insert into public.tokens_gestion_cita (negocio_id, cita_id, token_hash, expira_en)
  values (v_cita.negocio_id, v_cita.id, p_token_hash, v_cita.inicio);
end;
$$;

-- -----------------------------------------------------------------------------
-- Panel: miembros con su correo (auth.users no es accesible por la API).
-- -----------------------------------------------------------------------------
create or replace function public.listar_miembros(p_negocio_id uuid)
returns table (id uuid, user_id uuid, email text, rol public.rol_miembro, activo boolean, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.user_id, u.email::text, m.rol, m.activo, m.created_at
    from public.miembros m
    join auth.users u on u.id = m.user_id
   where m.negocio_id = p_negocio_id
     and private.es_miembro(p_negocio_id, array['owner', 'admin'])
   order by m.created_at;
$$;

-- -----------------------------------------------------------------------------
-- Permisos de ejecución (mínimos)
-- -----------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon;

grant execute on function public.obtener_negocio_publico(text) to anon, authenticated, service_role;
grant execute on function public.obtener_disponibilidad(text, uuid, uuid, date) to anon, authenticated, service_role;

grant execute on function public.crear_negocio(text, text, text, text) to authenticated;
grant execute on function public.aceptar_invitacion(text) to authenticated;
grant execute on function public.crear_token_gestion_panel(uuid, text) to authenticated;
grant execute on function public.listar_miembros(uuid) to authenticated;

grant execute on function public.crear_reserva_publica(text, uuid, uuid, timestamptz, text, text, text, text, boolean, text) to service_role;
grant execute on function public.obtener_cita_por_token(text) to service_role;
grant execute on function public.cancelar_cita_por_token(text) to service_role;
grant execute on function public.reprogramar_cita_por_token(text, timestamptz, text) to service_role;
grant execute on function public.reclamar_recordatorios(timestamptz, timestamptz, integer) to service_role;
grant execute on function public.liberar_recordatorio(uuid) to service_role;
grant execute on function public.registrar_token_gestion(uuid, text) to service_role;

-- Las funciones de política vuelven a necesitar EXECUTE para authenticated.
grant execute on function private.es_miembro(uuid, text[]) to authenticated;
grant execute on function private.es_profesional_propio(uuid) to authenticated;
grant execute on function private.puede_gestionar_ruta(text) to authenticated;
grant execute on function private.puede_leer_ruta(text) to authenticated;
