-- =============================================================================
-- Row Level Security: denegar por defecto, permitir solo lo explícito.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Privilegios: anon no tiene acceso directo a ninguna tabla ni función.
-- -----------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon, public;
revoke truncate, references, trigger on all tables in schema public from authenticated;

alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;
alter default privileges for role postgres in schema public revoke execute on functions from anon, public;
alter default privileges for role postgres in schema private revoke execute on functions from public;

-- -----------------------------------------------------------------------------
-- Funciones auxiliares (SECURITY DEFINER + search_path vacío, sin recursión RLS)
-- -----------------------------------------------------------------------------
create or replace function private.es_miembro(p_negocio_id uuid, p_roles text[] default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.miembros m
     where m.negocio_id = p_negocio_id
       and m.user_id = (select auth.uid())
       and m.activo
       and (p_roles is null or m.rol::text = any (p_roles))
  );
$$;

-- ¿El profesional está vinculado al usuario actual (miembro activo)?
create or replace function private.es_profesional_propio(p_profesional_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.profesionales p
      join public.miembros m on m.id = p.miembro_id
     where p.id = p_profesional_id
       and m.user_id = (select auth.uid())
       and m.activo
  );
$$;

-- ¿Puede el usuario gestionar archivos de la carpeta "<negocio_id>/..."?
create or replace function private.puede_gestionar_ruta(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.miembros m
     where m.user_id = (select auth.uid())
       and m.activo
       and m.rol in ('owner', 'admin')
       and m.negocio_id::text = (storage.foldername(p_name))[1]
  );
$$;

create or replace function private.puede_leer_ruta(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.miembros m
     where m.user_id = (select auth.uid())
       and m.activo
       and m.negocio_id::text = (storage.foldername(p_name))[1]
  );
$$;

revoke execute on all functions in schema private from public, anon;
grant execute on function private.es_miembro(uuid, text[]) to authenticated;
grant execute on function private.es_profesional_propio(uuid) to authenticated;
grant execute on function private.puede_gestionar_ruta(text) to authenticated;
grant execute on function private.puede_leer_ruta(text) to authenticated;

-- -----------------------------------------------------------------------------
-- Activar RLS en TODAS las tablas
-- -----------------------------------------------------------------------------
alter table public.negocios enable row level security;
alter table public.miembros enable row level security;
alter table public.invitaciones enable row level security;
alter table public.profesionales enable row level security;
alter table public.servicios enable row level security;
alter table public.profesional_servicios enable row level security;
alter table public.horarios_laborales enable row level security;
alter table public.bloqueos enable row level security;
alter table public.clientes enable row level security;
alter table public.citas enable row level security;
alter table public.tokens_gestion_cita enable row level security;
alter table public.audit_log enable row level security;

-- -----------------------------------------------------------------------------
-- negocios: la creación es por RPC (crear_negocio). No hay DELETE.
-- -----------------------------------------------------------------------------
create policy negocios_select on public.negocios
  for select to authenticated
  using (private.es_miembro(id));

create policy negocios_update on public.negocios
  for update to authenticated
  using (private.es_miembro(id, array['owner', 'admin']))
  with check (private.es_miembro(id, array['owner', 'admin']));

-- -----------------------------------------------------------------------------
-- miembros: alta solo por RPC (crear_negocio / aceptar_invitacion).
-- owner gestiona a todos; admin solo a miembros staff (sin escalar roles).
-- -----------------------------------------------------------------------------
create policy miembros_select on public.miembros
  for select to authenticated
  using (private.es_miembro(negocio_id));

create policy miembros_update on public.miembros
  for update to authenticated
  using (
    private.es_miembro(negocio_id, array['owner'])
    or (private.es_miembro(negocio_id, array['admin']) and rol = 'staff')
  )
  with check (
    private.es_miembro(negocio_id, array['owner'])
    or (private.es_miembro(negocio_id, array['admin']) and rol = 'staff')
  );

create policy miembros_delete on public.miembros
  for delete to authenticated
  using (
    private.es_miembro(negocio_id, array['owner'])
    or (private.es_miembro(negocio_id, array['admin']) and rol = 'staff')
  );

-- -----------------------------------------------------------------------------
-- invitaciones
-- -----------------------------------------------------------------------------
create policy invitaciones_select on public.invitaciones
  for select to authenticated
  using (private.es_miembro(negocio_id, array['owner', 'admin']));

create policy invitaciones_insert on public.invitaciones
  for insert to authenticated
  with check (
    invitado_por = (select auth.uid())
    and (
      private.es_miembro(negocio_id, array['owner'])
      or (private.es_miembro(negocio_id, array['admin']) and rol = 'staff')
    )
  );

create policy invitaciones_delete on public.invitaciones
  for delete to authenticated
  using (
    private.es_miembro(negocio_id, array['owner'])
    or (private.es_miembro(negocio_id, array['admin']) and rol = 'staff')
  );

-- -----------------------------------------------------------------------------
-- Catálogo del negocio: lectura para miembros, gestión para owner/admin.
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['profesionales', 'servicios', 'profesional_servicios', 'horarios_laborales', 'bloqueos'] loop
    execute format(
      'create policy %I on public.%I for select to authenticated using (private.es_miembro(negocio_id))',
      t || '_select', t
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (private.es_miembro(negocio_id, array[''owner'', ''admin'']))',
      t || '_insert', t
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (private.es_miembro(negocio_id, array[''owner'', ''admin''])) with check (private.es_miembro(negocio_id, array[''owner'', ''admin'']))',
      t || '_update', t
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using (private.es_miembro(negocio_id, array[''owner'', ''admin'']))',
      t || '_delete', t
    );
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- clientes: todos los miembros leen y crean (para agendar); owner/admin editan y borran.
-- -----------------------------------------------------------------------------
create policy clientes_select on public.clientes
  for select to authenticated
  using (private.es_miembro(negocio_id));

create policy clientes_insert on public.clientes
  for insert to authenticated
  with check (private.es_miembro(negocio_id));

create policy clientes_update on public.clientes
  for update to authenticated
  using (private.es_miembro(negocio_id, array['owner', 'admin']))
  with check (private.es_miembro(negocio_id, array['owner', 'admin']));

create policy clientes_delete on public.clientes
  for delete to authenticated
  using (private.es_miembro(negocio_id, array['owner', 'admin']));

-- -----------------------------------------------------------------------------
-- citas: todos los miembros ven la agenda; staff solo modifica las suyas.
-- -----------------------------------------------------------------------------
create policy citas_select on public.citas
  for select to authenticated
  using (private.es_miembro(negocio_id));

create policy citas_insert on public.citas
  for insert to authenticated
  with check (
    private.es_miembro(negocio_id, array['owner', 'admin'])
    or (private.es_miembro(negocio_id, array['staff']) and private.es_profesional_propio(profesional_id))
  );

create policy citas_update on public.citas
  for update to authenticated
  using (
    private.es_miembro(negocio_id, array['owner', 'admin'])
    or (private.es_miembro(negocio_id, array['staff']) and private.es_profesional_propio(profesional_id))
  )
  with check (
    private.es_miembro(negocio_id, array['owner', 'admin'])
    or (private.es_miembro(negocio_id, array['staff']) and private.es_profesional_propio(profesional_id))
  );

create policy citas_delete on public.citas
  for delete to authenticated
  using (private.es_miembro(negocio_id, array['owner', 'admin']));

-- -----------------------------------------------------------------------------
-- tokens_gestion_cita: sin políticas => nadie accede directamente (solo RPC).
-- audit_log: solo lectura para owner/admin; se escribe desde triggers.
-- -----------------------------------------------------------------------------
create policy audit_log_select on public.audit_log
  for select to authenticated
  using (private.es_miembro(negocio_id, array['owner', 'admin']));

revoke insert, update, delete on public.audit_log from authenticated;
revoke all on public.tokens_gestion_cita from authenticated;
