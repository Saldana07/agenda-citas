-- =============================================================================
-- Tipo de negocio: define cómo se ve la página de reservas del cliente.
-- El enum lista todos los tipos previstos; la restricción solo permite los que
-- ya tienen vista propia. Para habilitar otro: nueva vista + quitarlo de la lista
-- de la restricción en una migración.
-- =============================================================================

create type public.tipo_negocio as enum ('barberia', 'salon_belleza', 'spa', 'unas', 'estetica');

alter table public.negocios
  add column tipo public.tipo_negocio not null default 'barberia',
  add constraint negocios_tipo_disponible check (tipo in ('barberia', 'salon_belleza'));

-- -----------------------------------------------------------------------------
-- crear_negocio: ahora recibe el tipo. Se reemplaza la firma anterior.
-- -----------------------------------------------------------------------------
drop function public.crear_negocio(text, text, text, text);

create function public.crear_negocio(
  p_nombre text,
  p_slug text,
  p_telefono_whatsapp text default null,
  p_zona_horaria text default 'America/Bogota',
  p_tipo public.tipo_negocio default 'barberia'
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
    insert into public.negocios (nombre, slug, telefono_whatsapp, zona_horaria, tipo)
    values (
      trim(p_nombre),
      lower(trim(p_slug)),
      nullif(trim(p_telefono_whatsapp), ''),
      coalesce(p_zona_horaria, 'America/Bogota'),
      coalesce(p_tipo, 'barberia')
    )
    returning id into v_id;
  exception
    when unique_violation then
      raise exception 'slug_en_uso' using errcode = 'P0001';
    when check_violation then
      raise exception 'tipo_no_disponible' using errcode = 'P0001';
  end;

  insert into public.miembros (user_id, negocio_id, rol) values (v_uid, v_id, 'owner');
  return v_id;
end;
$$;

revoke execute on function public.crear_negocio(text, text, text, text, public.tipo_negocio) from public, anon;
grant execute on function public.crear_negocio(text, text, text, text, public.tipo_negocio) to authenticated;

-- -----------------------------------------------------------------------------
-- obtener_negocio_publico: incluye el tipo para elegir la vista del cliente.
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
      'tipo', n.tipo,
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
-- obtener_cita_por_token: incluye el tipo (la página "Tu cita" usa la misma vista).
-- -----------------------------------------------------------------------------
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
      'nombre', n.nombre, 'slug', n.slug, 'tipo', n.tipo, 'zona_horaria', n.zona_horaria,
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
