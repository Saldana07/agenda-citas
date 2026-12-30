-- =============================================================================
-- Cada cuánto se ofrecen las horas de un profesional (9:00, 9:30, 10:00…).
-- El dueño elige las horas que atiende y el cliente ve exactamente esas.
-- null = no lo ha elegido: se mantiene el paso de 15 minutos de siempre.
-- =============================================================================
alter table public.profesionales
  add column intervalo_min smallint check (intervalo_min between 5 and 240);

-- Igual que antes, pero el paso entre horas es el de cada profesional.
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
    select p.id, coalesce(p.intervalo_min, 15) as paso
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
       make_interval(mins => profs.paso)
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

-- Ahora también guarda el intervalo, en la misma transacción que la semana.
drop function public.guardar_horario_semana(uuid, jsonb);
create function public.guardar_horario_semana(
  p_profesional_id uuid,
  p_franjas jsonb,
  p_intervalo_min integer default null
)
returns integer
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_negocio_id uuid;
  v_total integer;
begin
  if jsonb_typeof(p_franjas) is distinct from 'array' or jsonb_array_length(p_franjas) > 200
     or p_intervalo_min not between 5 and 240 then
    raise exception 'datos_invalidos' using errcode = 'P0001';
  end if;

  -- RLS: solo se encuentra si quien llama es miembro del negocio del profesional.
  select p.negocio_id into v_negocio_id from public.profesionales p where p.id = p_profesional_id;
  if v_negocio_id is null then
    raise exception 'profesional_no_encontrado' using errcode = 'P0001';
  end if;

  delete from public.horarios_laborales where profesional_id = p_profesional_id;

  begin
    insert into public.horarios_laborales (negocio_id, profesional_id, dia_semana, hora_inicio, hora_fin)
    select v_negocio_id, p_profesional_id, (f ->> 'dia')::smallint, (f ->> 'inicio')::time, (f ->> 'fin')::time
      from jsonb_array_elements(p_franjas) as f;
  exception
    when exclusion_violation then
      raise exception 'horarios_cruzados' using errcode = 'P0001';
    when check_violation or invalid_datetime_format or invalid_text_representation or not_null_violation then
      raise exception 'datos_invalidos' using errcode = 'P0001';
  end;

  get diagnostics v_total = row_count;

  -- null = no cambiar cada cuánto se ofrecen las horas.
  if p_intervalo_min is not null then
    update public.profesionales set intervalo_min = p_intervalo_min where id = p_profesional_id;
  end if;
  return v_total;
end;
$$;

revoke execute on function public.guardar_horario_semana(uuid, jsonb, integer) from public, anon;
grant execute on function public.guardar_horario_semana(uuid, jsonb, integer) to authenticated;
