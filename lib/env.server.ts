import "server-only";
import { z } from "zod";

/**
 * Variables secretas: solo se pueden importar desde código de servidor
 * (`server-only` rompe el build si un componente cliente lo importa).
 */
const vacioComoIndefinido = (v: unknown) => (v === "" ? undefined : v);

const serverSchema = z
  .object({
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
    TURNSTILE_SECRET_KEY: z.string().min(1),
    UPSTASH_REDIS_REST_URL: z.preprocess(vacioComoIndefinido, z.url().optional()),
    UPSTASH_REDIS_REST_TOKEN: z.preprocess(vacioComoIndefinido, z.string().min(1).optional()),
    /** Solo desarrollo/CI: limitador en memoria (por proceso). Prohibido en producción. */
    RATE_LIMIT_MEMORIA: z.preprocess(vacioComoIndefinido, z.literal("1").optional()),
    RESEND_API_KEY: z.preprocess(vacioComoIndefinido, z.string().min(1).optional()),
    EMAIL_FROM: z.string().min(3),
    CRON_SECRET: z.string().min(32, "CRON_SECRET debe tener al menos 32 caracteres"),
    VERCEL_ENV: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    const produccion = env.VERCEL_ENV === "production";
    const upstash = !!env.UPSTASH_REDIS_REST_URL && !!env.UPSTASH_REDIS_REST_TOKEN;
    if (produccion && env.RATE_LIMIT_MEMORIA) {
      ctx.addIssue({ code: "custom", path: ["RATE_LIMIT_MEMORIA"], message: "No se permite en producción" });
    }
    if (!upstash && !(env.RATE_LIMIT_MEMORIA && !produccion)) {
      ctx.addIssue({
        code: "custom",
        path: ["UPSTASH_REDIS_REST_URL"],
        message: "Configura Upstash (o RATE_LIMIT_MEMORIA=1 solo en desarrollo)",
      });
    }
    if (produccion && !env.RESEND_API_KEY) {
      ctx.addIssue({ code: "custom", path: ["RESEND_API_KEY"], message: "Obligatoria en producción" });
    }
  });

type ServerEnv = z.infer<typeof serverSchema>;

let cache: ServerEnv | null = null;

/** Se valida de forma perezosa para no romper `next build` sin secretos. */
export function serverEnv(): ServerEnv {
  cache ??= serverSchema.parse(process.env);
  return cache;
}
