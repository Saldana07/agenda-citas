-- =============================================================================
-- Guardar el horario semanal completo de un profesional en una sola transacción.
-- SECURITY INVOKER: corre con los permisos de quien llama, así que las políticas
-- RLS de horarios_laborales deciden (solo owner/admin del negocio pueden).
-- =============================================================================

create function public.guardar_horario_semana(p_profesional_id uuid, p_franjas jsonb)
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
  if jsonb_typeof(p_franjas) is distinct from 'array' or jsonb_array_length(p_franjas) > 50 then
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
  return v_total;
end;
$$;

revoke execute on function public.guardar_horario_semana(uuid, jsonb) from public, anon;
grant execute on function public.guardar_horario_semana(uuid, jsonb) to authenticated;
