-- ¿El negocio atiende ese servicio ese día? Distingue "día lleno" (se ofrece la
-- lista de espera) de "día cerrado" (no). Solo devuelve un sí/no.
create function public.dia_con_horario(p_slug text, p_servicio_id uuid, p_profesional_id uuid, p_fecha date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.negocios n
      join public.horarios_laborales h on h.negocio_id = n.id
      join public.profesionales p on p.id = h.profesional_id and p.activo
      join public.profesional_servicios ps on ps.profesional_id = p.id and ps.servicio_id = p_servicio_id
     where n.slug = p_slug
       and n.activo
       and h.dia_semana = extract(dow from p_fecha)
       and (p_profesional_id is null or p.id = p_profesional_id)
       and p_fecha between (now() at time zone n.zona_horaria)::date
                       and (now() at time zone n.zona_horaria)::date + 90
  );
$$;

revoke execute on function public.dia_con_horario(text, uuid, uuid, date) from public;
grant execute on function public.dia_con_horario(text, uuid, uuid, date) to anon, authenticated, service_role;
