import * as Sentry from "@sentry/nextjs";
import { opcionesComunesSentry } from "@/lib/sentry-scrub";

Sentry.init(opcionesComunesSentry);
