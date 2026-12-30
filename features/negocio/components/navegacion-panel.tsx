"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Route } from "next";
import { cn } from "@/lib/utils";

export interface ItemNav {
  href: Route;
  etiqueta: string;
}

export function NavegacionPanel({ items }: { items: ItemNav[] }) {
  const ruta = usePathname();
  return (
    <nav aria-label="Panel" className="flex gap-1 overflow-x-auto md:flex-col">
      {items.map((item) => {
        const activo = ruta === item.href || ruta.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={activo ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-2 text-sm whitespace-nowrap transition-colors",
              activo ? "bg-primary text-primary-foreground" : "hover:bg-muted",
            )}
          >
            {item.etiqueta}
          </Link>
        );
      })}
    </nav>
  );
}
