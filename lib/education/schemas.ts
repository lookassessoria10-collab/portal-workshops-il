// Contratos Zod da área educacional (cadastro mínimo, perfil, preferências e convites).
import { z } from "zod";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .email("Informe um e-mail válido.")
  .max(254, "E-mail muito longo.");

// Supabase Auth aceita até 72 bytes (bcrypt).
const password = z
  .string()
  .min(8, "A senha deve ter pelo menos 8 caracteres.")
  .max(72, "A senha deve ter no máximo 72 caracteres.");

export const educationSignUpSchema = z
  .object({ email, password, passwordConfirmation: z.string() })
  .refine((value) => value.password === value.passwordConfirmation, {
    path: ["passwordConfirmation"],
    message: "As senhas não conferem."
  });

export const educationSignInSchema = z.object({ email, password: z.string().min(1, "Informe a senha.").max(72) });

export const educationRecoverySchema = z.object({ email });

export const educationNewPasswordSchema = z
  .object({ password, passwordConfirmation: z.string() })
  .refine((value) => value.password === value.passwordConfirmation, {
    path: ["passwordConfirmation"],
    message: "As senhas não conferem."
  });

export const professionOptions = [
  "Biomédica(o)",
  "Cirurgiã(ão)-dentista",
  "Enfermeira(o)",
  "Esteticista",
  "Farmacêutica(o)",
  "Fisioterapeuta",
  "Médica(o)",
  "Estudante",
  "Outra"
] as const;

const ufs = [
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"
] as const;

export const studyPreferencesSchema = z
  .object({
    interestCategoryIds: z.array(z.string().uuid()).max(20).default([]),
    preferredFormats: z
      .array(z.enum(["simulatedCase", "anatomy", "productLab", "visualChallenge", "interactiveLesson", "commentedWorkshop", "technologyComparison", "timeline"]))
      .max(8)
      .default([]),
    weeklyGoalMinutes: z.number().int().min(0).max(600).nullable().default(null)
  })
  .strict();

export type StudyPreferences = z.infer<typeof studyPreferencesSchema>;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional()
    .transform((value) => value ?? null);

export const educationProfileSchema = z.object({
  fullName: z.string().trim().min(3, "Informe seu nome.").max(120),
  profession: z.enum(professionOptions, { message: "Selecione sua profissão." }),
  state: z
    .union([z.enum(ufs), z.literal("")])
    .optional()
    .transform((value) => (value ? value : null)),
  city: optionalText(80),
  preferences: studyPreferencesSchema.default({ interestCategoryIds: [], preferredFormats: [], weeklyGoalMinutes: null }),
  marketingOptIn: z.boolean().default(false)
});

export const educationOnboardingSchema = educationProfileSchema.extend({
  acceptTerms: z.literal(true, { message: "É preciso aceitar os termos e o aviso de privacidade." }),
  termsVersionIds: z.array(z.string().uuid()).min(1, "Versão dos termos ausente.").max(4)
});

export const invitationCreateSchema = z
  .object({
    label: z.string().trim().min(3).max(120),
    origin: z.enum(["workshop", "manual", "campaign", "pilot"]),
    cohortLabel: optionalText(80),
    workshopId: z.string().uuid().nullable().default(null),
    registrationIds: z.array(z.string().uuid()).max(500).default([]),
    grantScopeType: z.enum(["allPremium", "category", "experience"]).default("allPremium"),
    grantScopeId: z.string().uuid().nullable().default(null),
    accessDurationDays: z.number().int().min(1).max(3650).nullable().default(30),
    validDays: z.number().int().min(1).max(180).default(30),
    maxUses: z.number().int().min(1).max(1000).default(1)
  })
  .refine((value) => (value.grantScopeType === "allPremium") === (value.grantScopeId === null), {
    path: ["grantScopeId"],
    message: "Escopo inconsistente."
  })
  .refine((value) => value.registrationIds.length === 0 || value.maxUses === 1, {
    path: ["maxUses"],
    message: "Convites individuais de inscrições são de uso único."
  });

/** Aceita apenas caminhos da área educacional e do painel educacional (evita redirecionamento aberto). */
export function safeEducationRedirect(value: unknown, fallback = "/educacao/inicio") {
  if (typeof value !== "string") return fallback;
  const allowed = value === "/educacao" || value.startsWith("/educacao/") || value === "/painel/educacao" || value.startsWith("/painel/educacao/");
  if (!allowed || value.startsWith("//") || value.includes("\\")) return fallback;
  if (/[\r\n]/.test(value)) return fallback;
  return value;
}
