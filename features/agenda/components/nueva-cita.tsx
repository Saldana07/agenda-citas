"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Campo } from "@/components/formulario/campo";
import { OpcionRadio } from "@/components/opcion-radio";
import { formatearHora } from "@/lib/fechas";
import { crearCitaPanel, horariosLibresPanel } from "../acciones";

interface Props {
  zonaHoraria: string;
  fechaInicial: string;
  profesionales: { id: string; nombre: string; servicioIds: string[] }[];
  servicios: { id: string; nombre: string; duracion_min: number }[];
}

export function NuevaCita({ zonaHoraria, fechaInicial, profesionales, servicios }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [profesionalId, setProfesionalId] = useState(profesionales[0]?.id ?? "");
  const [servicioId, setServicioId] = useState("");
  const [fecha, setFecha] = useState(fechaInicial);
  // Los horarios se guardan junto con la consulta que los produjo; así, al cambiar
  // profesional/servicio/fecha, los resultados viejos se descartan sin setState en el efecto.
  const [resultado, setResultado] = useState<{ clave: string; horarios: string[] } | null>(null);
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [notas, setNotas] = useState("");
  const [errores, setErrores] = useState<Record<string, string[]>>({});
  const [pendiente, iniciar] = useTransition();
  const [cargando, iniciarCarga] = useTransition();

  const serviciosDelProfesional = servicios.filter((s) =>
    profesionales.find((p) => p.id === profesionalId)?.servicioIds.includes(s.id),
  );

  const consultaCompleta = abierto && !!profesionalId && !!servicioId && !!fecha;
  const clave = `${profesionalId}|${servicioId}|${fecha}`;
  const horarios = consultaCompleta && resultado?.clave === clave ? resultado.horarios : [];
  const inicio = seleccion && horarios.includes(seleccion) ? seleccion : null;
  const setInicio = setSeleccion;

  useEffect(() => {
    if (!consultaCompleta) return;
    let vigente = true;
    iniciarCarga(async () => {
      const r = await horariosLibresPanel({ profesionalId, servicioId, fecha });
      if (vigente) setResultado({ clave, horarios: r.ok ? r.datos : [] });
    });
    return () => {
      vigente = false;
    };
  }, [consultaCompleta, clave, profesionalId, servicioId, fecha]);

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    iniciar(async () => {
      setErrores({});
      if (!inicio) return void toast.error("Elige una hora.");
      const r = await crearCitaPanel({
        clienteId: "",
        nuevoCliente: { nombre, telefono },
        servicioId,
        profesionalId,
        inicio,
        notas,
      });
      if (r.ok) {
        toast.success("Cita creada.");
        setAbierto(false);
        setNombre("");
        setTelefono("");
        setNotas("");
      } else {
        toast.error(r.error);
        setErrores(r.campos ?? {});
      }
    });
  };

  const selectClase = "border-input bg-background h-9 rounded-md border px-2 text-sm";
  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button disabled={profesionales.length === 0}>Nueva cita</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nueva cita</DialogTitle>
        </DialogHeader>
        <form onSubmit={guardar} noValidate className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="nc-profesional" etiqueta="Profesional">
              <select
                id="nc-profesional"
                className={selectClase}
                value={profesionalId}
                onChange={(e) => {
                  setProfesionalId(e.target.value);
                  setServicioId("");
                }}
              >
                {profesionales.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo id="nc-servicio" etiqueta="Servicio" error={errores.servicioId?.[0]}>
              <select
                id="nc-servicio"
                className={selectClase}
                value={servicioId}
                onChange={(e) => setServicioId(e.target.value)}
              >
                <option value="">Elige…</option>
                {serviciosDelProfesional.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre} ({s.duracion_min} min)
                  </option>
                ))}
              </select>
            </Campo>
          </div>
          <Campo id="nc-fecha" etiqueta="Fecha">
            <Input id="nc-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </Campo>
          <fieldset aria-busy={cargando}>
            <legend className="mb-2 text-sm font-medium">Hora disponible</legend>
            {!servicioId ? (
              <p className="text-sm text-muted-foreground">Elige un servicio.</p>
            ) : cargando ? (
              <p className="text-sm text-muted-foreground">Buscando horarios…</p>
            ) : horarios.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin horarios libres ese día.</p>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {horarios.map((h) => (
                  <OpcionRadio
                    key={h}
                    name="nc-hora"
                    value={h}
                    checked={inicio === h}
                    onChange={setInicio}
                    className="grid h-9 place-items-center text-sm has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground"
                  >
                    {formatearHora(h, zonaHoraria)}
                  </OpcionRadio>
                ))}
              </div>
            )}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo
              id="nc-nombre"
              etiqueta="Nombre del cliente"
              error={errores["nuevoCliente.nombre"]?.[0] ?? errores.clienteId?.[0]}
            >
              <Input id="nc-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
            </Campo>
            <Campo
              id="nc-telefono"
              etiqueta="Celular"
              error={errores["nuevoCliente.telefono"]?.[0]}
              ayuda="Si ya existe, se reutiliza."
            >
              <Input
                id="nc-telefono"
                type="tel"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
              />
            </Campo>
          </div>
          <Campo id="nc-notas" etiqueta="Notas (opcional)">
            <Textarea
              id="nc-notas"
              rows={2}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              maxLength={1000}
            />
          </Campo>
          <Button type="submit" disabled={pendiente || !inicio}>
            {pendiente ? "Guardando…" : "Crear cita"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
