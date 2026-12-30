"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Campo, describedBy } from "@/components/formulario/campo";
import { ConfirmarAccion } from "@/components/confirmar-accion";
import type { Rol } from "@/lib/auth/sesion";
import { actualizarMiembro, eliminarMiembro, invitarMiembro, revocarInvitacion } from "../acciones";
import { invitacionSchema } from "../esquemas";

interface Miembro {
  id: string;
  user_id: string;
  email: string;
  rol: Rol;
  rolNombre: string;
  activo: boolean;
}
interface Invitacion {
  id: string;
  email: string;
  rol: Rol;
  expira_en: string;
}

const ROLES: { valor: Rol; nombre: string }[] = [
  { valor: "owner", nombre: "Dueño" },
  { valor: "admin", nombre: "Administrador" },
  { valor: "staff", nombre: "Profesional" },
];

export function GestionEquipo({
  miembros,
  invitaciones,
  miRol,
  miUsuarioId,
}: {
  miembros: Miembro[];
  invitaciones: Invitacion[];
  miRol: Rol;
  miUsuarioId: string;
}) {
  const [pendiente, iniciar] = useTransition();
  const puedeGestionar = (m: Miembro) => miRol === "owner" || (miRol === "admin" && m.rol === "staff");
  const rolesAsignables = miRol === "owner" ? ROLES : ROLES.filter((r) => r.valor === "staff");

  const ejecutar = (fn: () => Promise<{ ok: boolean; error?: string }>, exito: string) =>
    iniciar(async () => {
      const r = await fn();
      if (r.ok) toast.success(exito);
      else toast.error(r.error);
    });

  return (
    <div className="grid gap-8">
      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">Miembros</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Correo</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {miembros.map((m) => {
              const editable = puedeGestionar(m) && m.user_id !== miUsuarioId;
              return (
                <TableRow key={m.id}>
                  <TableCell>
                    {m.email}
                    {m.user_id === miUsuarioId && <span className="text-muted-foreground"> (tú)</span>}
                  </TableCell>
                  <TableCell>
                    {editable ? (
                      <select
                        aria-label={`Rol de ${m.email}`}
                        className="h-8 rounded-md border border-input bg-background px-2 text-sm"
                        defaultValue={m.rol}
                        disabled={pendiente}
                        onChange={(e) =>
                          ejecutar(() => actualizarMiembro(m.id, { rol: e.target.value }), "Rol actualizado.")
                        }
                      >
                        {(miRol === "owner" ? ROLES : ROLES.filter((r) => r.valor === "staff")).map((r) => (
                          <option key={r.valor} value={r.valor}>
                            {r.nombre}
                          </option>
                        ))}
                      </select>
                    ) : (
                      m.rolNombre
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={m.activo ? "secondary" : "outline"}>
                      {m.activo ? "Activo" : "Inactivo"}
                    </Badge>
                  </TableCell>
                  <TableCell className="flex justify-end gap-2">
                    {editable && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={pendiente}
                          onClick={() =>
                            ejecutar(
                              () => actualizarMiembro(m.id, { activo: !m.activo }),
                              m.activo ? "Acceso suspendido." : "Acceso reactivado.",
                            )
                          }
                        >
                          {m.activo ? "Suspender" : "Reactivar"}
                        </Button>
                        <ConfirmarAccion
                          disparador={
                            <Button size="sm" variant="ghost">
                              Quitar
                            </Button>
                          }
                          titulo={`¿Quitar a ${m.email} del equipo?`}
                          descripcion="Perderá el acceso al panel de inmediato."
                          confirmar="Quitar"
                          destructiva
                          onConfirmar={async () => {
                            const r = await eliminarMiembro(m.id);
                            if (r.ok) toast.success("Miembro quitado.");
                            else toast.error(r.error);
                          }}
                        />
                      </>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </section>

      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">Invitar</h2>
        <FormularioInvitacion roles={rolesAsignables.filter((r) => r.valor !== "owner")} />
        {invitaciones.length > 0 && (
          <ul className="grid gap-2">
            {invitaciones.map((i) => (
              <li
                key={i.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm"
              >
                <span>
                  {i.email} · {ROLES.find((r) => r.valor === i.rol)?.nombre} · vence{" "}
                  {new Date(i.expira_en).toLocaleDateString("es-CO")}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={pendiente}
                  onClick={() => ejecutar(() => revocarInvitacion(i.id), "Invitación revocada.")}
                >
                  Revocar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function FormularioInvitacion({ roles }: { roles: { valor: Rol; nombre: string }[] }) {
  const [pendiente, iniciar] = useTransition();
  const form = useForm<z.input<typeof invitacionSchema>, unknown, z.output<typeof invitacionSchema>>({
    mode: "onTouched",
    resolver: zodResolver(invitacionSchema),
    defaultValues: { email: "", rol: "staff" },
  });
  const e = form.formState.errors;

  return (
    <form
      noValidate
      className="flex flex-wrap items-end gap-3"
      onSubmit={form.handleSubmit(() =>
        iniciar(async () => {
          const r = await invitarMiembro(form.getValues());
          if (r.ok) {
            toast.success(
              r.datos.correoEnviado
                ? "Invitación enviada."
                : "Invitación creada, pero el correo no se pudo enviar.",
            );
            form.reset();
          } else toast.error(r.error);
        }),
      )}
    >
      <Campo id="email-invitacion" etiqueta="Correo" error={e.email?.message}>
        <Input
          id="email-invitacion"
          type="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="w-64"
          aria-invalid={!!e.email}
          aria-describedby={describedBy("email-invitacion", e.email?.message)}
          {...form.register("email")}
        />
      </Campo>
      <Campo id="rol-invitacion" etiqueta="Rol">
        <select
          id="rol-invitacion"
          className="h-9 rounded-md border border-input bg-background px-2 text-sm"
          {...form.register("rol")}
        >
          {roles.map((r) => (
            <option key={r.valor} value={r.valor}>
              {r.nombre}
            </option>
          ))}
        </select>
      </Campo>
      <Button type="submit" disabled={pendiente}>
        Enviar invitación
      </Button>
    </form>
  );
}
