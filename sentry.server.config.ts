import * as Sentry from "@sentry/nextjs";
import { opcionesComunesSentry } from "@/lib/sentry-scrub";

Sentry.init({
  ...opcionesComunesSentry,
  // No adjuntar variables locales: podrían contener datos personales.
  includeLocalVariables: false,
});
