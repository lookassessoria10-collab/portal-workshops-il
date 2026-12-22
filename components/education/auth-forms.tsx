"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  completeEducationProfileAction,
  educationRecoverAction,
  educationSignInAction,
  educationSignUpAction,
  educationUpdatePasswordAction,
  redeemEducationInvitationAction,
  requestEducationAccountDeletionAction,
  updateStudyPreferencesAction,
  type EducationFormState
} from "@/app/actions/education-auth";
import { professionOptions } from "@/lib/education/schemas";
import { cn } from "@/lib/utils";

// Campos com alvo de toque e letra maiores que os do portal (16px evita zoom no iPhone).
const control = "focus-ring min-h-[3.25rem] w-full rounded-xl border-2 border-edu-line bg-white px-4 text-base transition-colors duration-150 hover:border-edu-ink";

function Field({ label, error, help, children }: { label: string; error?: string; help?: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-2 font-semibold">
      <span>{label}</span>
      {children}
      {help && <span className="text-sm font-normal text-edu-stone">{help}</span>}
      {error && <span className="text-sm font-semibold text-edu-redDark">{error}</span>}
    </label>
  );
}

function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={control} />;
}

function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={control} />;
}

function Submit({ children, variant = "primary" }: { children: React.ReactNode; variant?: "primary" | "secondary" }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" aria-disabled={pending} disabled={pending} className={cn("focus-ring edu-btn w-full sm:w-fit", variant === "primary" ? "edu-btn-red" : "edu-btn-line")}>
      {pending ? "Enviando…" : children}
    </button>
  );
}

export function FormMessage({ state }: { state: EducationFormState | null }) {
  if (!state?.message) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={cn("rounded-xl p-4 font-semibold", state.ok ? "bg-edu-okSoft" : "bg-edu-warnSoft")}
    >
      {state.message}
    </p>
  );
}

export function SignUpForm() {
  const [state, action] = useActionState(educationSignUpAction, null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="grid gap-4" noValidate>
      <FormMessage state={state} />
      <Field label="E-mail" error={state?.fieldErrors?.email}>
        <Input name="email" type="email" required autoComplete="email" />
      </Field>
      <Field label="Senha" help="Mínimo de 8 caracteres." error={state?.fieldErrors?.password}>
        <Input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
      </Field>
      <Field label="Confirme a senha" error={state?.fieldErrors?.passwordConfirmation}>
        <Input name="passwordConfirmation" type="password" required autoComplete="new-password" />
      </Field>
      <p className="text-sm text-edu-stone">
        Depois de confirmar o e-mail, você completa um perfil curto e aceita os termos de uso.
      </p>
      <Submit>Criar conta</Submit>
    </form>
  );
}

export function SignInForm({ next, initialError }: { next?: string; initialError?: string }) {
  const [state, action] = useActionState(educationSignInAction, initialError ? { ok: false, message: initialError } : null);
  return (
    <form action={action} className="grid gap-4">
      <FormMessage state={state} />
      <input type="hidden" name="next" value={next ?? "/educacao/inicio"} />
      <Field label="E-mail">
        <Input name="email" type="email" required autoComplete="email" />
      </Field>
      <Field label="Senha">
        <Input name="password" type="password" required autoComplete="current-password" />
      </Field>
      <Submit>Entrar</Submit>
    </form>
  );
}

export function RecoveryForm() {
  const [state, action] = useActionState(educationRecoverAction, null);
  return (
    <form action={action} className="grid gap-3">
      <FormMessage state={state} />
      <Field label="E-mail da conta">
        <Input name="email" type="email" required autoComplete="email" />
      </Field>
      <Submit variant="secondary">Enviar link de recuperação</Submit>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action] = useActionState(educationUpdatePasswordAction, null);
  if (state?.ok) {
    return (
      <div className="grid gap-4">
        <FormMessage state={state} />
        <Link href="/educacao/inicio" className="focus-ring font-semibold underline underline-offset-4">Ir para a IL Educação</Link>
      </div>
    );
  }
  return (
    <form action={action} className="grid gap-4">
      <FormMessage state={state} />
      <Field label="Nova senha" help="Mínimo de 8 caracteres." error={state?.fieldErrors?.password}>
        <Input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
      </Field>
      <Field label="Confirme a nova senha" error={state?.fieldErrors?.passwordConfirmation}>
        <Input name="passwordConfirmation" type="password" required autoComplete="new-password" />
      </Field>
      <Submit>Salvar nova senha</Submit>
    </form>
  );
}

const ufs = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];

export type OnboardingDefaults = {
  fullName?: string;
  profession?: string;
  state?: string | null;
  city?: string | null;
  interestCategoryIds?: string[];
  marketingOptIn?: boolean;
};

export function OnboardingForm({
  terms,
  categories,
  defaults
}: {
  terms: Array<{ id: string; kind: string; title: string; version: string }>;
  categories: Array<{ id: string; name: string }>;
  defaults?: OnboardingDefaults;
}) {
  const [state, action] = useActionState(completeEducationProfileAction, null);
  const errors = state?.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-5">
      <FormMessage state={state} />
      <Field label="Nome completo" error={errors.fullName}>
        <Input name="fullName" required minLength={3} maxLength={120} autoComplete="name" defaultValue={defaults?.fullName} />
      </Field>
      <Field label="Profissão" error={errors.profession}>
        <Select name="profession" required defaultValue={defaults?.profession ?? ""}>
          <option value="" disabled>Selecione</option>
          {professionOptions.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
        <Field label="UF (opcional)" error={errors.state}>
          <Select name="state" defaultValue={defaults?.state ?? ""}>
            <option value="">—</option>
            {ufs.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
          </Select>
        </Field>
        <Field label="Cidade (opcional)" error={errors.city}>
          <Input name="city" maxLength={80} autoComplete="address-level2" defaultValue={defaults?.city ?? ""} />
        </Field>
      </div>
      {categories.length > 0 && (
        <fieldset className="grid gap-2">
          <legend className="mb-2 font-semibold">Assuntos de interesse (opcional)</legend>
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => (
              <label key={category.id} className="inline-flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border-2 border-edu-line bg-white px-4 font-semibold transition-colors duration-150 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-edu-ink hover:border-edu-ink has-[:checked]:border-edu-red has-[:checked]:bg-edu-blush">
                <input type="checkbox" name="interestCategoryIds" value={category.id} defaultChecked={defaults?.interestCategoryIds?.includes(category.id)} className="h-5 w-5 accent-edu-red outline-none" />
                {category.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <label className="flex gap-3">
        <input type="checkbox" name="marketingOptIn" defaultChecked={defaults?.marketingOptIn} className="mt-0.5 h-5 w-5 shrink-0 accent-edu-red" />
        <span>Quero receber avisos sobre novas experiências da IL Educação (opcional).</span>
      </label>
      {terms.map((item) => <input key={item.id} type="hidden" name="termsVersionIds" value={item.id} />)}
      <label className="flex gap-3 rounded-xl bg-edu-fog p-4">
        <input type="checkbox" name="acceptTerms" required className="mt-0.5 h-5 w-5 shrink-0 accent-edu-red" />
        <span>
          Li e aceito os{" "}
          <Link href="/educacao/termos" target="_blank" className="font-semibold underline underline-offset-4">termos de uso</Link> e o{" "}
          <Link href="/educacao/privacidade" target="_blank" className="font-semibold underline underline-offset-4">aviso de privacidade</Link>
          {terms.length > 0 && <> (versão {terms.map((item) => item.version).join(" / ")})</>}. Entendo que as simulações são
          fictícias e não substituem formação prática supervisionada.
          {errors.acceptTerms && <span className="mt-1 block font-semibold">{errors.acceptTerms}</span>}
        </span>
      </label>
      {terms.length === 0 && (
        <p role="alert" className="text-sm font-semibold">Os termos não puderam ser carregados. Tente novamente mais tarde.</p>
      )}
      <Submit>Salvar e continuar</Submit>
    </form>
  );
}

export function InvitationRedeemForm({ token, hasPending, signupOpen = false }: { token: string | null; hasPending: boolean; signupOpen?: boolean }) {
  const [state, action] = useActionState(async () => redeemEducationInvitationAction(token ?? undefined), null);
  if (state) {
    return (
      <div className="grid gap-4">
        <p role={state.status === "ok" ? "status" : "alert"} className="rounded-xl bg-edu-fog p-4 font-semibold">
          {state.message}
        </p>
        {state.status === "ok" && <Link href="/educacao/inicio" className="focus-ring font-semibold underline underline-offset-4">Ver meus conteúdos</Link>}
        {state.status === "unauthenticated" && (
          <div className="flex flex-wrap gap-3">
            <Link href="/educacao/entrar" className="focus-ring edu-btn">Entrar</Link>
            {signupOpen && <Link href="/educacao/cadastro" className="focus-ring edu-btn edu-btn-red">Criar conta</Link>}
          </div>
        )}
        {state.status === "profileRequired" && <Link href="/educacao/boas-vindas" className="focus-ring font-semibold underline underline-offset-4">Completar perfil</Link>}
      </div>
    );
  }
  if (!token && !hasPending) {
    return <p className="text-edu-stone">Abra o link do convite que você recebeu da equipe da IL.</p>;
  }
  return (
    <form action={action}>
      <Submit>Usar convite</Submit>
    </form>
  );
}

export function PreferencesForm({ categories, selected }: { categories: Array<{ id: string; name: string }>; selected: string[] }) {
  const [state, action] = useActionState(updateStudyPreferencesAction, null);
  return (
    <form action={action} className="grid gap-4">
      <FormMessage state={state} />
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-semibold">Assuntos de interesse</legend>
        <div className="flex flex-wrap gap-2">
          {categories.map((category) => (
            <label key={category.id} className="inline-flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border-2 border-edu-line bg-white px-4 font-semibold transition-colors duration-150 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-edu-ink hover:border-edu-ink has-[:checked]:border-edu-red has-[:checked]:bg-edu-blush">
              <input type="checkbox" name="interestCategoryIds" value={category.id} defaultChecked={selected.includes(category.id)} className="h-5 w-5 accent-edu-red outline-none" />
              {category.name}
            </label>
          ))}
        </div>
      </fieldset>
      <Submit variant="secondary">Salvar preferências</Submit>
    </form>
  );
}

export function DeletionRequestForm({ alreadyRequested }: { alreadyRequested: boolean }) {
  const [state, action] = useActionState(async () => requestEducationAccountDeletionAction(), null);
  if (alreadyRequested && !state) {
    return <p className="text-edu-stone">Seu pedido de exclusão já foi registrado e está em andamento.</p>;
  }
  if (state) return <FormMessage state={state} />;
  return (
    <form action={action} className="grid gap-3">
      <p className="text-edu-stone">
        Você pode pedir a exclusão da sua conta educacional e dos dados de estudo. A equipe da IL conclui o pedido conforme a política de
        retenção.
      </p>
      <div>
        <Submit variant="secondary">Solicitar exclusão da conta</Submit>
      </div>
    </form>
  );
}
