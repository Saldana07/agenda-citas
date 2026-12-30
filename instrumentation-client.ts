import * as Sentry from "@sentry/nextjs";
import { opcionesComunesSentry } from "@/lib/sentry-scrub";

// Sin Session Replay: grabaría datos personales de formularios y agenda.
Sentry.init(opcionesComunesSentry);

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
