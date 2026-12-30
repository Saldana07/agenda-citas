import "server-only";
import { headers } from "next/headers";

/**
 * IP del cliente. En Vercel `x-forwarded-for` lo fija la plataforma
 * (el primer valor es el cliente real). Fuera de Vercel, configúralo en tu proxy.
 */
export async function ipCliente(): Promise<string> {
  const h = await headers();
  const xff = h.get("x-forwarded-for");
  const ip = xff?.split(",")[0]?.trim() || h.get("x-real-ip") || "desconocida";
  return ip.slice(0, 64);
}
