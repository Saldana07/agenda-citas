-- =============================================================================
-- Auditoría de acciones sensibles (sin datos personales en "datos").
-- =============================================================================
create or replace function private.registrar_auditoria(
  p_negocio_id uuid, p_accion text, p_entidad text, p_entidad_id uuid, p_datos jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Si el negocio se está eliminando no hay dónde registrar.
  if exists (select 1 from public.negocios n where n.id = p_negocio_id) then
    insert into public.audit_log (negocio_id, actor_id, accion, entidad, entidad_id, datos)
    values (p_negocio_id, (select auth.uid()), p_accion, p_entidad, p_entidad_id, coalesce(p_datos, '{}'::jsonb));
  end if;
end;
$$;

-- miembros: alta, cambio de rol/estado y baja.
create or replace function private.tg_auditar_miembros()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.registrar_auditoria(new.negocio_id, 'miembro.agregado', 'miembros', new.id,
      jsonb_build_object('rol', new.rol, 'user_id', new.user_id));
  elsif tg_op = 'UPDATE' then
    if new.rol is distinct from old.rol then
      perform private.registrar_auditoria(new.negocio_id, 'miembro.rol_cambiado', 'miembros', new.id,
        jsonb_build_object('antes', old.rol, 'despues', new.rol, 'user_id', new.user_id));
    end if;
    if new.activo is distinct from old.activo then
      perform private.registrar_auditoria(new.negocio_id, 'miembro.activo_cambiado', 'miembros', new.id,
        jsonb_build_object('activo', new.activo, 'user_id', new.user_id));
    end if;
  elsif tg_op = 'DELETE' then
    perform private.registrar_auditoria(old.negocio_id, 'miembro.eliminado', 'miembros', old.id,
      jsonb_build_object('rol', old.rol, 'user_id', old.user_id));
  end if;
  return null;
end;
$$;

create trigger miembros_auditoria
  after insert or update or delete on public.miembros
  for each row execute function private.tg_auditar_miembros();

-- citas: cancelaciones y cambios de precio.
create or replace function private.tg_auditar_citas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.estado = 'cancelada' and old.estado <> 'cancelada' then
    perform private.registrar_auditoria(new.negocio_id, 'cita.cancelada', 'citas', new.id,
      jsonb_build_object('estado_anterior', old.estado, 'inicio', new.inicio));
  end if;
  if new.precio_cop is distinct from old.precio_cop then
    perform private.registrar_auditoria(new.negocio_id, 'cita.precio_cambiado', 'citas', new.id,
      jsonb_build_object('antes', old.precio_cop, 'despues', new.precio_cop));
  end if;
  return null;
end;
$$;

create trigger citas_auditoria
  after update on public.citas
  for each row execute function private.tg_auditar_citas();

-- clientes: borrado (habeas data). Solo se registra el id.
create or replace function private.tg_auditar_clientes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.registrar_auditoria(old.negocio_id, 'cliente.eliminado', 'clientes', old.id, '{}'::jsonb);
  return null;
end;
$$;

create trigger clientes_auditoria
  after delete on public.clientes
  for each row execute function private.tg_auditar_clientes();

-- servicios: cambios de precio.
create or replace function private.tg_auditar_servicios()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.precio_cop is distinct from old.precio_cop then
    perform private.registrar_auditoria(new.negocio_id, 'servicio.precio_cambiado', 'servicios', new.id,
      jsonb_build_object('antes', old.precio_cop, 'despues', new.precio_cop));
  end if;
  return null;
end;
$$;

create trigger servicios_auditoria
  after update of precio_cop on public.servicios
  for each row execute function private.tg_auditar_servicios();

revoke execute on all functions in schema private from public, anon;
grant execute on function private.es_miembro(uuid, text[]) to authenticated;
grant execute on function private.es_profesional_propio(uuid) to authenticated;
grant execute on function private.puede_gestionar_ruta(text) to authenticated;
grant execute on function private.puede_leer_ruta(text) to authenticated;

-- =============================================================================
-- Storage
--   publico: logos y fotos de profesionales (lectura pública, escritura owner/admin)
--   privado: cualquier otro archivo; se sirve con signed URLs.
-- Ruta obligatoria: "<negocio_id>/<archivo>".
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('publico', 'publico', true, 2097152, array['image/png', 'image/jpeg', 'image/webp']),
  ('privado', 'privado', false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy "publico: owner/admin suben" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'publico' and private.puede_gestionar_ruta(name));

create policy "publico: owner/admin actualizan" on storage.objects
  for update to authenticated
  using (bucket_id = 'publico' and private.puede_gestionar_ruta(name))
  with check (bucket_id = 'publico' and private.puede_gestionar_ruta(name));

create policy "publico: owner/admin borran" on storage.objects
  for delete to authenticated
  using (bucket_id = 'publico' and private.puede_gestionar_ruta(name));

create policy "publico: miembros listan" on storage.objects
  for select to authenticated
  using (bucket_id = 'publico' and private.puede_leer_ruta(name));

create policy "privado: miembros leen" on storage.objects
  for select to authenticated
  using (bucket_id = 'privado' and private.puede_leer_ruta(name));

create policy "privado: owner/admin suben" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'privado' and private.puede_gestionar_ruta(name));

create policy "privado: owner/admin actualizan" on storage.objects
  for update to authenticated
  using (bucket_id = 'privado' and private.puede_gestionar_ruta(name))
  with check (bucket_id = 'privado' and private.puede_gestionar_ruta(name));

create policy "privado: owner/admin borran" on storage.objects
  for delete to authenticated
  using (bucket_id = 'privado' and private.puede_gestionar_ruta(name));

-- =============================================================================
-- Realtime: la agenda escucha cambios en citas (Realtime aplica RLS al suscriptor).
-- =============================================================================
alter publication supabase_realtime add table public.citas;
