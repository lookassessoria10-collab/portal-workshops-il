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
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { professionOptions } from "@/lib/education/schemas";
import { cn } from "@/lib/utils";

function Submit({ children, variant = "primary" }: { children: React.ReactNode; variant?: "primary" | "gold" | "secondary" }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} aria-disabled={pending} disabled={pending} className="w-full sm:w-auto">
      {pending ? "Enviando…" : children}
    </Button>
  );
}

export function FormMessage({ state }: { state: EducationFormState | null }) {
  if (!state?.message) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={cn("rounded-2xl p-3 text-sm font-semibold", state.ok ? "bg-il-cream text-il-black" : "bg-white text-il-black ring-1 ring-il-black/20")}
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
      <p className="text-xs leading-5 text-neutral-600">
        Depois de confirmar o e-mail, você completa um perfil curto e aceita os termos de uso.
      </p>
      <Submit variant="gold">Criar conta</Submit>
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
          <legend className="text-sm font-semibold">Assuntos de interesse (opcional)</legend>
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => (
              <label key={category.id} className="focus-within:outline focus-within:outline-2 focus-within:outline-il-gold inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-white/80 px-4 text-sm ring-1 ring-il-line has-[:checked]:bg-il-cream has-[:checked]:ring-il-goldDark">
                <input type="checkbox" name="interestCategoryIds" value={category.id} defaultChecked={defaults?.interestCategoryIds?.includes(category.id)} className="accent-il-goldDark" />
                {category.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <label className="flex gap-3 text-sm leading-6">
        <input type="checkbox" name="marketingOptIn" defaultChecked={defaults?.marketingOptIn} className="mt-1 h-4 w-4 accent-il-goldDark" />
        <span>Quero receber avisos sobre novas experiências da IL Educação (opcional).</span>
      </label>
      {terms.map((item) => <input key={item.id} type="hidden" name="termsVersionIds" value={item.id} />)}
      <label className="flex gap-3 rounded-2xl bg-white/80 p-4 text-sm leading-6 ring-1 ring-il-line">
        <input type="checkbox" name="acceptTerms" required className="mt-1 h-4 w-4 accent-il-goldDark" />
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
      <Submit variant="gold">Salvar e continuar</Submit>
    </form>
  );
}

export function InvitationRedeemForm({ token, hasPending, signupOpen = false }: { token: string | null; hasPending: boolean; signupOpen?: boolean }) {
  const [state, action] = useActionState(async () => redeemEducationInvitationAction(token ?? undefined), null);
  if (state) {
    return (
      <div className="grid gap-4">
        <p role={state.status === "ok" ? "status" : "alert"} className="rounded-2xl bg-white/85 p-4 text-sm font-semibold ring-1 ring-il-line">
          {state.message}
        </p>
        {state.status === "ok" && <Link href="/educacao/inicio" className="focus-ring font-semibold underline underline-offset-4">Ver meus conteúdos</Link>}
        {state.status === "unauthenticated" && (
          <div className="flex flex-wrap gap-3">
            <Link href="/educacao/entrar" className="focus-ring inline-flex min-h-11 items-center rounded-full bg-il-black px-5 text-sm font-semibold text-white">Entrar</Link>
            {signupOpen && <Link href="/educacao/cadastro" className="focus-ring inline-flex min-h-11 items-center rounded-full bg-il-gold px-5 text-sm font-bold text-il-black">Criar conta</Link>}
          </div>
        )}
        {state.status === "profileRequired" && <Link href="/educacao/boas-vindas" className="focus-ring font-semibold underline underline-offset-4">Completar perfil</Link>}
      </div>
    );
  }
  if (!token && !hasPending) {
    return <p className="text-sm text-neutral-600">Abra o link do convite que você recebeu da equipe da IL.</p>;
  }
  return (
    <form action={action}>
      <Submit variant="gold">Usar convite</Submit>
    </form>
  );
}

export function PreferencesForm({ categories, selected }: { categories: Array<{ id: string; name: string }>; selected: string[] }) {
  const [state, action] = useActionState(updateStudyPreferencesAction, null);
  return (
    <form action={action} className="grid gap-4">
      <FormMessage state={state} />
      <fieldset className="grid gap-2">
        <legend className="text-sm font-semibold">Assuntos de interesse</legend>
        <div className="flex flex-wrap gap-2">
          {categories.map((category) => (
            <label key={category.id} className="focus-within:outline focus-within:outline-2 focus-within:outline-il-gold inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-white/80 px-4 text-sm ring-1 ring-il-line has-[:checked]:bg-il-cream has-[:checked]:ring-il-goldDark">
              <input type="checkbox" name="interestCategoryIds" value={category.id} defaultChecked={selected.includes(category.id)} className="accent-il-goldDark" />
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
    return <p className="text-sm text-neutral-600">Seu pedido de exclusão já foi registrado e está em andamento.</p>;
  }
  if (state) return <FormMessage state={state} />;
  return (
    <form action={action} className="grid gap-3">
      <p className="text-sm leading-6 text-neutral-600">
        Você pode pedir a exclusão da sua conta educacional e dos dados de estudo. A equipe da IL conclui o pedido conforme a política de
        retenção.
      </p>
      <div>
        <Submit variant="secondary">Solicitar exclusão da conta</Submit>
      </div>
    </form>
  );
}
