import type { Metadata } from "next";
import Link from "next/link";
import type { Route } from "next";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BloqueosProfesional } from "@/features/profesionales/components/bloqueos-profesional";
import { FormularioProfesional } from "@/features/profesionales/components/formulario-profesional";
import { EditorSemana } from "@/features/horarios/components/editor-semana";
import { ServiciosProfesional } from "@/features/profesionales/components/servicios-profesional";
import { EliminarProfesional } from "@/features/profesionales/components/eliminar-profesional";
import { AvisoReservable } from "@/features/profesionales/components/aviso-reservable";
import { listarMiembros } from "@/features/miembros/datos";
import { permisos, requerirPermiso } from "@/lib/auth/sesion";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validacion";

export const metadata: Metadata = { title: "Profesional" };

export default async function DetalleProfesional({ params }: PageProps<"/panel/profesionales/[id]">) {
  const ctx = await requerirPermiso(permisos.gestionarCatalogo);
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const supabase = await createClient();
  const [{ data: profesional }, { data: servicios }, { data: horarios }, { data: bloqueos }, miembros] =
    await Promise.all([
      supabase
        .from("profesionales")
        .select("id, nombre, bio, activo, miembro_id, intervalo_min, profesional_servicios(servicio_id)")
        .eq("id", id)
        .eq("negocio_id", ctx.negocio.id)
        .maybeSingle(),
      supabase
        .from("servicios")
        .select("id, nombre, activo, duracion_min, buffer_min")
        .eq("negocio_id", ctx.negocio.id)
        .order("nombre"),
      supabase
        .from("horarios_laborales")
        .select("id, dia_semana, hora_inicio, hora_fin")
        .eq("profesional_id", id),
      supabase
        .from("bloqueos")
        .select("id, inicio, fin, motivo")
        .eq("profesional_id", id)
        .gte("fin", new Date().toISOString())
        .order("inicio"),
      listarMiembros(ctx.negocio.id),
    ]);
  if (!profesional) notFound();

  return (
    <div className="grid max-w-3xl gap-6">
      <div>
        <Link href="/panel/profesionales" className="text-sm underline underline-offset-4">
          ← Profesionales
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">{profesional.nombre}</h1>
      </div>
      <AvisoReservable
        nombre={profesional.nombre}
        sinServicios={profesional.profesional_servicios.length === 0}
        sinHorario={(horarios ?? []).length === 0}
      />
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Datos</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <FormularioProfesional
            profesional={profesional}
            miembros={miembros.map((m) => ({ id: m.id, etiqueta: `${m.email} (${m.rolNombre})` }))}
          />
        </CardContent>
      </Card>
      <Card id="servicios" className="scroll-mt-4">
        <CardHeader>
          <CardTitle>
            <h2>Servicios que presta</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ServiciosProfesional
            profesionalId={profesional.id}
            servicios={servicios ?? []}
            asignados={profesional.profesional_servicios.map((ps) => ps.servicio_id)}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Horario semanal</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <EditorSemana
            profesionalId={profesional.id}
            profesionalNombre={profesional.nombre}
            inicial={(horarios ?? []).map((h) => ({
              dia: h.dia_semana,
              inicio: h.hora_inicio.slice(0, 5),
              fin: h.hora_fin.slice(0, 5),
            }))}
            intervaloInicial={profesional.intervalo_min}
            servicios={(servicios ?? []).filter(
              (s) => s.activo && profesional.profesional_servicios.some((ps) => ps.servicio_id === s.id),
            )}
          />
          <Link
            href={`/panel/horarios?profesional=${profesional.id}` as Route}
            className="mt-3 inline-block text-sm underline-offset-4 hover:underline"
          >
            Ver cómo lo verán tus clientes →
          </Link>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Bloqueos (vacaciones, almuerzo, etc.)</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <BloqueosProfesional
            profesionalId={profesional.id}
            bloqueos={bloqueos ?? []}
            zonaHoraria={ctx.negocio.zona_horaria}
          />
        </CardContent>
      </Card>
      <EliminarProfesional id={profesional.id} nombre={profesional.nombre} />
    </div>
  );
}
