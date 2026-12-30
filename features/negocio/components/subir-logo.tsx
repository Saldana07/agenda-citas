"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { guardarLogo } from "../acciones";

const TIPOS = ["image/png", "image/jpeg", "image/webp"];
const MAX_BYTES = 2 * 1024 * 1024;

/** Sube el logo al bucket público en "<negocio_id>/..." (las políticas de Storage lo exigen). */
export function SubirLogo({ negocioId, logoUrl }: { negocioId: string; logoUrl: string | null }) {
  const [url, setUrl] = useState(logoUrl);
  const [pendiente, iniciar] = useTransition();

  const subir = (archivo: File) =>
    iniciar(async () => {
      if (!TIPOS.includes(archivo.type)) return void toast.error("Usa una imagen PNG, JPG o WebP.");
      if (archivo.size > MAX_BYTES) return void toast.error("La imagen debe pesar menos de 2 MB.");
      const ext = archivo.type.split("/")[1];
      const ruta = `${negocioId}/logo-${crypto.randomUUID()}.${ext}`;
      const supabase = createClient();
      const { error } = await supabase.storage
        .from("publico")
        .upload(ruta, archivo, { contentType: archivo.type, upsert: false });
      if (error) return void toast.error("No se pudo subir la imagen.");
      const publica = supabase.storage.from("publico").getPublicUrl(ruta).data.publicUrl;
      const r = await guardarLogo(publica);
      if (!r.ok) return void toast.error(r.error);
      setUrl(publica);
      toast.success("Logo actualizado.");
    });

  return (
    <div className="flex flex-wrap items-center gap-4">
      {url ? (
        <Image
          src={url}
          alt="Logo actual"
          width={64}
          height={64}
          className="rounded-lg border object-cover"
        />
      ) : (
        <div className="size-16 rounded-lg bg-muted" aria-hidden />
      )}
      <label className="grid gap-1 text-sm">
        <span>Logo (PNG, JPG o WebP, máx. 2 MB)</span>
        <input
          type="file"
          accept={TIPOS.join(",")}
          disabled={pendiente}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) subir(f);
            e.target.value = "";
          }}
        />
      </label>
      {url && (
        <Button
          variant="ghost"
          size="sm"
          disabled={pendiente}
          onClick={() =>
            iniciar(async () => {
              const r = await guardarLogo(null);
              if (r.ok) setUrl(null);
              else toast.error(r.error);
            })
          }
        >
          Quitar logo
        </Button>
      )}
    </div>
  );
}
