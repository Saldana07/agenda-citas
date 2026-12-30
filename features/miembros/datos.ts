import "server-only";
import { createClient } from "@/lib/supabase/server";

const ROL = { owner: "Dueño", admin: "Administrador", staff: "Profesional" } as const;

/** Miembros con correo (vía RPC: solo owner/admin del negocio obtienen filas). */
export async function listarMiembros(negocioId: string) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("listar_miembros", { p_negocio_id: negocioId });
  return (data ?? []).map((m) => ({ ...m, rolNombre: ROL[m.rol] }));
}
