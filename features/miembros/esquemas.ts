import { z } from "zod";
import { emailSchema } from "@/features/auth/esquemas";

export const invitacionSchema = z.object({
  email: emailSchema,
  rol: z.enum(["admin", "staff"]),
});

export const rolSchema = z.enum(["owner", "admin", "staff"]);
