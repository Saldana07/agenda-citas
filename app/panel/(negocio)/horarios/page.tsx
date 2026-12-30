import type { Metadata } from "next";
import Link from "next/link";
import type { Route } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EditorSemana } from "@/features/horarios/components/editor-semana";
import { VistaPrevia } from "@/features/horarios/components/vista-previa";
import { AvisoReservable } from "@/features/profesionales/components/aviso-reservable";
import { permisos, requerirPermiso } from "@/lib/auth/sesion";
import { fechaEnZona } from "@/lib/fechas";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Horarios" };

export default async function Horarios({ searchParams }: PageProps<"/panel/horarios">) {
  const ctx = await requerirPermiso(permisos.gestionarCatalogo);
  const { profesional: elegido } = await searchParams;
  const supabase = await createClient();

  const { data: profesionales } = await supabase
    .from("profesionales")
    .select("id, nombre, intervalo_min")
    .eq("negocio_id", ctx.negocio.id)
    .eq("activo", true)
    .order("nombre");

  if (!profesionales?.length) {
    return (
      <div className="grid gap-4">
        <h1 className="text-2xl font-semibold">Horarios</h1>
        <p className="text-muted-foreground">
          Primero agrega a tu equipo en{" "}
          <Link href="/panel/profesionales" className="underline underline-offset-4">
            Profesionales
          </Link>
          ; luego aquí defines qué días y horas atiende cada uno.
        </p>
      </div>
    );
  }

  const actual = profesionales.find((p) => p.id === elegido) ?? profesionales[0]!;
  const [{ data: horarios }, { data: asignados }] = await Promise.all([
    supabase
      .from("horarios_laborales")
      .select("dia_semana, hora_inicio, hora_fin")
      .eq("profesional_id", actual.id)
      .order("dia_semana")
      .order("hora_inicio"),
    supabase
      .from("profesional_servicios")
      .select("servicios!inner(id, nombre, duracion_min, buffer_min, activo)")
      .eq("profesional_id", actual.id),
  ]);

  const franjas = (horarios ?? []).map((h) => ({
    dia: h.dia_semana,
    inicio: h.hora_inicio.slice(0, 5),
    fin: h.hora_fin.slice(0, 5),
  }));
  const servicios = (asignados ?? [])
    .map((a) => a.servicios)
    .filter((s) => s.activo)
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
  // La vista previa se vuelve a consultar cuando cambia el horario guardado.
  const version = JSON.stringify([franjas, actual.intervalo_min]);

  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold">Horarios</h1>
        <p className="text-muted-foreground">
          Define qué días y horas atiende cada profesional. Con eso se calculan las horas que tus clientes
          pueden reservar.
        </p>
      </div>

      <nav aria-label="Profesionales" className="flex flex-wrap gap-2">
        {profesionales.map((p) => (
          <Link
            key={p.id}
            href={`/panel/horarios?profesional=${p.id}` as Route}
            aria-current={p.id === actual.id ? "page" : undefined}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm transition-colors",
              p.id === actual.id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
            )}
          >
            {p.nombre}
          </Link>
        ))}
      </nav>

      <AvisoReservable
        nombre={actual.nombre}
        sinServicios={servicios.length === 0}
        sinHorario={franjas.length === 0}
        accion={
          servicios.length === 0 && (
            <Link
              href={`/panel/profesionales/${actual.id}#servicios` as Route}
              className="mt-1 inline-block font-medium underline underline-offset-4"
            >
              Asignar servicios a {actual.nombre}
            </Link>
          )
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <Card>
          <CardHeader>
            <CardTitle>Semana de {actual.nombre}</CardTitle>
            <CardDescription>
              Elige un día y toca las horas que atiende: esas son las que verán tus clientes. Para vacaciones
              o un día libre puntual, usa{" "}
              <Link
                href={`/panel/profesionales/${actual.id}` as Route}
                className="underline underline-offset-4"
              >
                Bloqueos en su ficha
              </Link>
              .
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* key: al cambiar de profesional, el editor empieza desde su horario guardado. */}
            <EditorSemana
              key={actual.id}
              profesionalId={actual.id}
              profesionalNombre={actual.nombre}
              inicial={franjas}
              intervaloInicial={actual.intervalo_min}
              servicios={servicios}
            />
          </CardContent>
        </Card>

        <Card className="xl:sticky xl:top-4">
          <CardHeader>
            <CardTitle>Así lo verán tus clientes</CardTitle>
            <CardDescription>Horas disponibles para reservar con {actual.nombre}.</CardDescription>
          </CardHeader>
          <CardContent>
            <VistaPrevia
              key={actual.id}
              profesionalId={actual.id}
              servicios={servicios}
              zonaHoraria={ctx.negocio.zona_horaria}
              hoy={fechaEnZona(new Date(), ctx.negocio.zona_horaria)}
              slug={ctx.negocio.slug}
              version={version}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
