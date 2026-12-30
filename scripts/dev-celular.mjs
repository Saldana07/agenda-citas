/**
 * Abre la app en modo desarrollo para probarla desde el celular en la misma red Wi-Fi.
 *
 *   npm run dev:celular
 *
 * Detecta la IP del computador en la red, hace que los enlaces (WhatsApp, correos)
 * usen esa IP y, si Supabase local responde por ella, también la usa para Supabase
 * (así funciona el "En vivo" de la agenda en el celular). Solo para desarrollo.
 */
import { spawn } from "node:child_process";
import { createSocket } from "node:dgram";

const PUERTO = process.env.PORT ?? "3000";

/**
 * IP con la que el computador sale a la red. Se pregunta al sistema qué interfaz
 * usaría (connect en UDP no envía nada), así no se confunde con las redes
 * virtuales de VirtualBox, Docker o WSL.
 */
function ipDeRed() {
  return new Promise((resolver) => {
    const s = createSocket("udp4");
    s.on("error", () => resolver(null));
    s.connect(53, "1.1.1.1", () => {
      resolver(s.address().address);
      s.close();
    });
  });
}

async function responde(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(2000) });
    return r.status < 500;
  } catch {
    return false;
  }
}

const ip = await ipDeRed();
if (!ip) {
  console.error("No encontré una IP de red. ¿El computador está conectado al Wi-Fi?");
  process.exit(1);
}

const supabaseRed = `http://${ip}:54321`;
const supabaseOk = await responde(`${supabaseRed}/auth/v1/health`);
const env = {
  ...process.env,
  NEXT_PUBLIC_SITE_URL: `http://${ip}:${PUERTO}`,
  ALLOWED_DEV_ORIGINS: ip,
  ...(supabaseOk ? { NEXT_PUBLIC_SUPABASE_URL: supabaseRed } : {}),
};

process.stdout.write(`
  ┌───────────────────────────────────────────────────────────┐
  │  Abre en el celular (mismo Wi-Fi):                        │
  │    Reserva barbería:  http://${ip}:${PUERTO}/barberia-demo
  │    Reserva salón:     http://${ip}:${PUERTO}/salon-demo
  │    Panel:             http://${ip}:${PUERTO}/login
  └───────────────────────────────────────────────────────────┘
  Supabase por la red: ${supabaseOk ? "sí" : "no (la agenda no mostrará «En vivo» en el celular)"}
  Si el celular no carga la página, permite Node.js en el firewall de Windows.
`);

const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const hijo = spawn(npx, ["next", "dev", "-H", "0.0.0.0", "-p", PUERTO], {
  stdio: "inherit",
  env,
  shell: process.platform === "win32",
});
hijo.on("exit", (codigo) => process.exit(codigo ?? 0));
