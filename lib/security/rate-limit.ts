import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { serverEnv } from "@/lib/env.server";
import { hashToken } from "@/lib/security/tokens";

/**
 * Límites de peticiones para endpoints públicos (Upstash, ventana deslizante).
 * Los identificadores (IP, teléfono) se guardan hasheados: Redis no recibe PII.
 */
interface Limitador {
  limit(identificador: string): Promise<{ success: boolean }>;
}

let redis: Redis | null = null;
const limitadores = new Map<string, Limitador>();

const MS = { s: 1000, m: 60_000, h: 3_600_000 } as const;

/** Ventana fija en memoria, por proceso. Solo para desarrollo/CI (RATE_LIMIT_MEMORIA=1). */
export function limitadorEnMemoria(
  peticiones: number,
  ventanaMs: number,
  reloj = () => Date.now(),
): Limitador {
  const cubetas = new Map<string, { inicio: number; usadas: number }>();
  return {
    async limit(id) {
      const ahora = reloj();
      const c = cubetas.get(id);
      if (!c || ahora - c.inicio >= ventanaMs) {
        cubetas.set(id, { inicio: ahora, usadas: 1 });
        return { success: true };
      }
      c.usadas++;
      return { success: c.usadas <= peticiones };
    },
  };
}

function limitador(nombre: string, peticiones: number, ventana: `${number} ${"s" | "m" | "h"}`) {
  const clave = `${nombre}:${peticiones}:${ventana}`;
  let rl = limitadores.get(clave);
  if (!rl) {
    const env = serverEnv();
    if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
      // Solo llega aquí con RATE_LIMIT_MEMORIA=1 fuera de producción (validado en env.server.ts).
      const [n, unidad] = ventana.split(" ") as [string, keyof typeof MS];
      rl = limitadorEnMemoria(peticiones, Number(n) * MS[unidad]);
      limitadores.set(clave, rl);
      return rl;
    }
    redis ??= new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN });
    rl = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(peticiones, ventana),
      prefix: `rl:${nombre}`,
      analytics: false,
    });
    limitadores.set(clave, rl);
  }
  return rl;
}

export const LIMITES = {
  reservaPorIp: { nombre: "reserva-ip", peticiones: 10, ventana: "10 m" },
  reservaPorTelefono: { nombre: "reserva-tel", peticiones: 3, ventana: "1 h" },
  disponibilidadPorIp: { nombre: "disp-ip", peticiones: 60, ventana: "1 m" },
  tokenPorIp: { nombre: "token-ip", peticiones: 20, ventana: "10 m" },
} as const;

type Limite = (typeof LIMITES)[keyof typeof LIMITES];

/** Devuelve true si la petición está permitida. Si Redis falla, se niega (fail closed). */
export async function permitir(limite: Limite, identificador: string): Promise<boolean> {
  try {
    const { success } = await limitador(limite.nombre, limite.peticiones, limite.ventana).limit(
      hashToken(identificador),
    );
    return success;
  } catch {
    return false;
  }
}
