import { NextResponse } from "next/server";
import { obtenerContextoPanel, permisos } from "@/lib/auth/sesion";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validacion";

/**
 * Exporta todos los datos de un cliente en JSON (Ley 1581: derecho de acceso).
 * Usa la sesión del usuario: RLS limita el resultado a su negocio.
 */
export async function GET(_req: Request, { params }: RouteContext<"/panel/clientes/[id]/exportar">) {
  const ctx = await obtenerContextoPanel();
  if (!permisos.gestionarClientes(ctx.rol))
    return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  const supabase = await createClient();
  const { data: cliente } = await supabase
    .from("clientes")
    .select(
      "id, nombre, telefono, email, notas, alergias, acepto_tratamiento_datos, fecha_aceptacion, created_at, updated_at, citas(id, inicio, fin, estado, precio_cop, notas, origen, created_at, servicios(nombre), profesionales(nombre)), lista_espera(id, fecha, franja, estado, avisado_en, created_at, servicios(nombre), profesionales(nombre))",
    )
    .eq("id", id)
    .eq("negocio_id", ctx.negocio.id)
    .maybeSingle();
  if (!cliente) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  const cuerpo = JSON.stringify(
    { exportado_en: new Date().toISOString(), responsable: ctx.negocio.nombre, cliente },
    null,
    2,
  );
  return new NextResponse(cuerpo, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="cliente-${id}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
