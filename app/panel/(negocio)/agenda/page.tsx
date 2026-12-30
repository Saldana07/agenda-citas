import type { Metadata } from "next";
import Link from "next/link";
import { formatInTimeZone } from "date-fns-tz";
import { es } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { NuevaCita } from "@/features/agenda/components/nueva-cita";
import { TarjetaCita, type CitaAgenda } from "@/features/agenda/components/tarjeta-cita";
import { AgendaTiempoReal } from "@/features/agenda/components/tiempo-real";
import { rangoAgenda } from "@/features/agenda/rango";
import { obtenerContextoPanel, permisos } from "@/lib/auth/sesion";
import { fechaEnZona } from "@/lib/fechas";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Agenda" };

export default async function Agenda({ searchParams }: PageProps<"/panel/agenda">) {
  const ctx = await obtenerContextoPanel();
  const sp = await searchParams;
  const tz = ctx.negocio.zona_horaria;
  const rango = rangoAgenda(
    typeof sp.vista === "string" ? sp.vista : undefined,
    typeof sp.fecha === "string" ? sp.fecha : undefined,
    tz,
  );
  const filtroProfesional = typeof sp.profesional === "string" ? sp.profesional : "todos";

  const supabase = await createClient();
  const [{ data: profesionales }, { data: servicios }, { data: citasCrudas }] = await Promise.all([
    supabase
      .from("profesionales")
      .select("id, nombre, activo, miembro_id, profesional_servicios(servicio_id), miembros(user_id)")
      .eq("negocio_id", ctx.negocio.id)
      .order("nombre"),
    supabase
      .from("servicios")
      .select("id, nombre, duracion_min")
      .eq("negocio_id", ctx.negocio.id)
      .eq("activo", true)
      .order("nombre"),
    supabase
      .from("citas")
      .select(
        "id, inicio, fin, estado, precio_cop, notas, origen, profesional_id, clientes(nombre), servicios(nombre)",
      )
      .eq("negocio_id", ctx.negocio.id)
      .gte("inicio", rango.desde.toISOString())
      .lt("inicio", rango.hasta.toISOString())
      .order("inicio"),
  ]);

  const esAdmin = permisos.gestionarCatalogo(ctx.rol);
  const propios = new Set(
    (profesionales ?? []).filter((p) => p.miembros?.user_id === ctx.usuarioId).map((p) => p.id),
  );
  const puedeEditar = (profesionalId: string) => esAdmin || propios.has(profesionalId);

  const visibles = (profesionales ?? []).filter(
    (p) =>
      (filtroProfesional === "todos" || p.id === filtroProfesional) &&
      (p.activo || (citasCrudas ?? []).some((c) => c.profesional_id === p.id)),
  );
  const citas: CitaAgenda[] = (citasCrudas ?? []).map((c) => ({
    id: c.id,
    inicio: c.inicio,
    fin: c.fin,
    estado: c.estado,
    precio_cop: c.precio_cop,
    notas: c.notas,
    origen: c.origen,
    profesional_id: c.profesional_id,
    clienteNombre: c.clientes?.nombre ?? null,
    servicioNombre: c.servicios?.nombre ?? "",
  }));

  const url = (cambios: Record<string, string>) => {
    const p = new URLSearchParams({
      vista: rango.vista,
      fecha: rango.fecha,
      profesional: filtroProfesional,
      ...cambios,
    });
    return `/panel/agenda?${p.toString()}` as never;
  };
  const titulo =
    rango.vista === "dia"
      ? formatInTimeZone(new Date(`${rango.fecha}T12:00:00Z`), "UTC", "EEEE d 'de' MMMM", { locale: es })
      : `Semana del ${formatInTimeZone(new Date(`${rango.dias[0]}T12:00:00Z`), "UTC", "d 'de' MMMM", { locale: es })}`;
  const profesionalesNuevaCita = (profesionales ?? [])
    .filter((p) => p.activo && puedeEditar(p.id))
    .map((p) => ({
      id: p.id,
      nombre: p.nombre,
      servicioIds: p.profesional_servicios.map((s) => s.servicio_id),
    }));

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold first-letter:uppercase">{titulo}</h1>
          <AgendaTiempoReal negocioId={ctx.negocio.id} />
        </div>
        <NuevaCita
          zonaHoraria={tz}
          fechaInicial={rango.fecha}
          profesionales={profesionalesNuevaCita}
          servicios={servicios ?? []}
        />
      </div>

      <nav aria-label="Navegación de la agenda" className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline" size="sm">
          <Link
            href={url({ fecha: rango.anterior })}
            aria-label={rango.vista === "dia" ? "Día anterior" : "Semana anterior"}
          >
            ←
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link href={url({ fecha: fechaEnZona(new Date(), tz) })}>Hoy</Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link
            href={url({ fecha: rango.siguiente })}
            aria-label={rango.vista === "dia" ? "Día siguiente" : "Semana siguiente"}
          >
            →
          </Link>
        </Button>
        <div className="ml-2 flex rounded-md border p-0.5" role="group" aria-label="Vista">
          {(["dia", "semana"] as const).map((v) => (
            <Link
              key={v}
              href={url({ vista: v })}
              aria-current={rango.vista === v ? "page" : undefined}
              className={cn(
                "rounded px-3 py-1 text-sm",
                rango.vista === v && "bg-primary text-primary-foreground",
              )}
            >
              {v === "dia" ? "Día" : "Semana"}
            </Link>
          ))}
        </div>
        <form className="ml-auto flex items-center gap-2">
          <input type="hidden" name="vista" value={rango.vista} />
          <input type="hidden" name="fecha" value={rango.fecha} />
          <label htmlFor="filtro-profesional" className="text-sm">
            Profesional
          </label>
          <select
            id="filtro-profesional"
            name="profesional"
            defaultValue={filtroProfesional}
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
          >
            <option value="todos">Todos</option>
            {(profesionales ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
          <Button type="submit" size="sm" variant="outline">
            Ver
          </Button>
        </form>
      </nav>

      {visibles.length === 0 ? (
        <p className="text-muted-foreground">
          No hay profesionales.{" "}
          {esAdmin && (
            <Link href="/panel/profesionales" className="underline">
              Agrega el primero
            </Link>
          )}
        </p>
      ) : rango.vista === "dia" ? (
        <div className="grid gap-4 md:auto-cols-[minmax(240px,1fr)] md:grid-flow-col md:overflow-x-auto">
          {visibles.map((p) => {
            const suyas = citas.filter((c) => c.profesional_id === p.id);
            return (
              <section
                key={p.id}
                aria-labelledby={`col-${p.id}`}
                className="grid content-start gap-2 rounded-lg bg-muted/40 p-3"
              >
                <h2 id={`col-${p.id}`} className="font-semibold">
                  {p.nombre}{" "}
                  <span className="text-sm font-normal text-muted-foreground">({suyas.length})</span>
                </h2>
                {suyas.length === 0 && <p className="text-sm text-muted-foreground">Sin citas.</p>}
                {suyas.map((c) => (
                  <TarjetaCita
                    key={c.id}
                    cita={c}
                    zonaHoraria={tz}
                    editable={puedeEditar(c.profesional_id)}
                  />
                ))}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-7">
          {rango.dias.map((dia) => {
            const delDia = citas.filter(
              (c) =>
                fechaEnZona(new Date(c.inicio), tz) === dia &&
                visibles.some((p) => p.id === c.profesional_id),
            );
            return (
              <section
                key={dia}
                aria-labelledby={`dia-${dia}`}
                className="grid content-start gap-2 rounded-lg bg-muted/40 p-2"
              >
                <h2 id={`dia-${dia}`} className="text-sm font-semibold capitalize">
                  <Link
                    href={url({ vista: "dia", fecha: dia })}
                    className="underline-offset-4 hover:underline"
                  >
                    {formatInTimeZone(new Date(`${dia}T12:00:00Z`), "UTC", "EEE d", { locale: es })}
                  </Link>
                </h2>
                {delDia.length === 0 && <p className="text-xs text-muted-foreground">—</p>}
                {delDia.map((c) => (
                  <TarjetaCita
                    key={c.id}
                    cita={c}
                    zonaHoraria={tz}
                    editable={puedeEditar(c.profesional_id)}
                  />
                ))}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
