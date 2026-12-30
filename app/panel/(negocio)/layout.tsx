import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cerrarSesion } from "@/features/auth/acciones";
import { NavegacionPanel, type ItemNav } from "@/features/negocio/components/navegacion-panel";
import { SelectorNegocio } from "@/features/negocio/components/selector-negocio";
import { obtenerContextoPanel, permisos } from "@/lib/auth/sesion";

const NOMBRE_ROL = { owner: "Dueño", admin: "Administrador", staff: "Profesional" } as const;

export default async function NegocioLayout({ children }: LayoutProps<"/panel">) {
  const ctx = await obtenerContextoPanel();
  const admin = permisos.gestionarCatalogo(ctx.rol);

  const items: ItemNav[] = [
    { href: "/panel/agenda", etiqueta: "Agenda" },
    { href: "/panel/clientes", etiqueta: "Clientes" },
    ...(admin
      ? ([
          { href: "/panel/servicios", etiqueta: "Servicios" },
          { href: "/panel/horarios", etiqueta: "Horarios" },
          { href: "/panel/lista-espera", etiqueta: "Lista de espera" },
          { href: "/panel/profesionales", etiqueta: "Profesionales" },
          { href: "/panel/miembros", etiqueta: "Equipo" },
          { href: "/panel/negocio", etiqueta: "Negocio" },
        ] satisfies ItemNav[])
      : []),
    { href: "/panel/seguridad", etiqueta: "Seguridad" },
  ];

  return (
    <div className="flex min-h-full flex-1 flex-col md:flex-row">
      <aside className="border-b p-4 md:w-60 md:border-r md:border-b-0">
        <div className="mb-4 space-y-2">
          <p className="font-semibold">{ctx.negocio.nombre}</p>
          <Badge variant="secondary">{NOMBRE_ROL[ctx.rol]}</Badge>
          <SelectorNegocio
            actual={ctx.negocio.id}
            opciones={ctx.membresias.map((m) => ({ id: m.negocio.id, nombre: m.negocio.nombre }))}
          />
        </div>
        <NavegacionPanel items={items} />
        <div className="mt-4 grid gap-2 border-t pt-4 text-sm">
          <Link
            className="underline underline-offset-4"
            href={`/${ctx.negocio.slug}` as never}
            target="_blank"
          >
            Ver página de reservas
          </Link>
          <form action={cerrarSesion}>
            <Button type="submit" variant="ghost" size="sm" className="px-0">
              Cerrar sesión
            </Button>
          </form>
        </div>
      </aside>
      <main id="contenido" className="min-w-0 flex-1 p-4 md:p-6">
        {children}
      </main>
    </div>
  );
}
