import { NextResponse } from "next/server";
import { serverEnv } from "@/lib/env.server";
import { logger } from "@/lib/logger";
import { cronAutorizado } from "@/features/recordatorios/autorizacion";
import { enviarRecordatorios } from "@/features/recordatorios/enviar-recordatorios";
import { procesarListaEspera } from "@/features/lista-espera/server/avisos";

export const maxDuration = 60;

/** Vercel Cron llama con GET y `Authorization: Bearer $CRON_SECRET`. */
export async function GET(request: Request) {
  if (!cronAutorizado(request.headers.get("authorization"), serverEnv().CRON_SECRET)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const resumen = await enviarRecordatorios();
    // Respaldo: procesa turnos liberados que no se hayan avisado al momento.
    const listaEspera = await procesarListaEspera();
    logger.info("Cron procesado", { ...resumen, ...listaEspera });
    return NextResponse.json({ ...resumen, listaEspera }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
