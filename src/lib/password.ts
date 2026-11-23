import { z } from "zod";

export const passwordSchema = z.string()
  .min(10, "Au moins 10 caractères")
  .max(128, "Mot de passe trop long")
  .regex(/[A-Za-z]/, "Au moins une lettre")
  .regex(/\d/, "Au moins un chiffre");
