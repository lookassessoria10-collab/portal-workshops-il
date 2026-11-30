"use client";

import { useActionState } from "react";
import { submitPublicRegistration, type PublicRegistrationState } from "@/app/actions/public-registration";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useFormStartTracking } from "@/components/public/audience-tracker";

type DynamicField = {
  id: string;
  fieldType: string;
  label: string;
  helpText: string | null;
  placeholder: string | null;
  isRequired: boolean;
  optionsJson: unknown;
};

export function DynamicRegistrationForm({
  audienceEnabled = false,
  workshopId,
  fields,
  shiftOptions = []
}: {
  audienceEnabled?: boolean;
  workshopId: string;
  fields: DynamicField[];
  shiftOptions?: string[];
}) {
  const [state, action, pending] = useActionState<PublicRegistrationState, FormData>(submitPublicRegistration, {});
  // Primeira interação efetiva (digitar ou escolher). Só abrir a página não conta.
  const trackFormStart = useFormStartTracking(audienceEnabled, workshopId);

  return (
    <form action={action} onInput={trackFormStart} onChange={trackFormStart} className="grid gap-5">
      <input type="hidden" name="workshopId" value={workshopId} />
      <input className="hidden" tabIndex={-1} autoComplete="off" name="companyWebsite" />
      {state.message && (
        <div role="alert" className="rounded-md border border-il-gold bg-il-cream p-4 text-sm font-semibold text-il-black">
          {state.message}
        </div>
      )}
      {shiftOptions.length > 0 && (
        <Field label="Turno" error={state.fieldErrors?.selectedShift?.[0]}>
          <Select name="selectedShift" required>
            <option value="">Selecione</option>
            {shiftOptions.map((shift) => (
              <option key={shift} value={shift}>
                {shift}
              </option>
            ))}
          </Select>
        </Field>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Nome completo" error={state.fieldErrors?.fullName?.[0]}>
          <Input name="fullName" autoComplete="name" required />
        </Field>
        <Field label="WhatsApp com DDD" error={state.fieldErrors?.whatsapp?.[0]}>
          <Input name="whatsapp" inputMode="tel" autoComplete="tel" placeholder="(71) 99999-9999" required />
        </Field>
        <Field label="E-mail" error={state.fieldErrors?.email?.[0]}>
          <Input name="email" type="email" autoComplete="email" />
        </Field>
        <Field label="Profissão" error={state.fieldErrors?.profession?.[0]}>
          <Input name="profession" required />
        </Field>
        <Field label="Especialidade">
          <Input name="specialty" />
        </Field>
        <Field label="Clínica ou empresa">
          <Input name="companyName" />
        </Field>
        <Field label="Instagram profissional">
          <Input name="instagramProfile" placeholder="@perfil" />
        </Field>
        <Field label="Cidade" error={state.fieldErrors?.city?.[0]}>
          <Input name="city" required />
        </Field>
        <Field label="Estado" error={state.fieldErrors?.state?.[0]}>
          <Input name="state" maxLength={2} placeholder="BA" required />
        </Field>
        <Field label="Como soube do workshop?">
          <Input name="source" />
        </Field>
      </div>

      {fields.length > 0 && (
        <div className="grid gap-4 border-t border-il-line pt-5">
          {fields.map((field) => (
            <DynamicFieldInput key={field.id} field={field} />
          ))}
        </div>
      )}

      <div className="grid gap-3 rounded-md bg-il-cream p-4 text-sm">
        <label className="flex gap-3 font-semibold">
          <input type="checkbox" name="privacyAccepted" required />
          <span>Li e aceito a política de privacidade e entendo a finalidade da coleta dos dados.</span>
        </label>
        <label className="flex gap-3">
          <input type="checkbox" name="marketingAccepted" />
          <span>Autorizo receber comunicações da IL sobre workshops, produtos e conteúdos.</span>
        </label>
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? "Enviando..." : "Enviar inscrição"}
      </Button>
    </form>
  );
}

function DynamicFieldInput({ field }: { field: DynamicField }) {
  const name = `answer:${field.id}`;
  const options = Array.isArray(field.optionsJson) ? (field.optionsJson as string[]) : [];

  if (field.fieldType === "heading") return <h3 className="text-lg font-black">{field.label}</h3>;
  if (field.fieldType === "paragraph") return <p className="text-sm leading-6 text-neutral-600">{field.helpText ?? field.label}</p>;
  if (field.fieldType === "longText") {
    return (
      <Field label={field.label} help={field.helpText ?? undefined}>
        <Textarea name={name} placeholder={field.placeholder ?? undefined} required={field.isRequired} />
      </Field>
    );
  }
  if (["singleChoice", "select"].includes(field.fieldType)) {
    return (
      <Field label={field.label} help={field.helpText ?? undefined}>
        <Select name={name} required={field.isRequired}>
          <option value="">Selecione</option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </Select>
      </Field>
    );
  }
  if (field.fieldType === "checkbox") {
    return (
      <label className="flex gap-3 rounded-md border border-il-line bg-white p-4 text-sm font-semibold">
        <input type="checkbox" name={name} required={field.isRequired} />
        <span>{field.label}</span>
      </label>
    );
  }

  const type = field.fieldType === "email" ? "email" : field.fieldType === "number" ? "number" : field.fieldType === "date" ? "date" : "text";
  return (
    <Field label={field.label} help={field.helpText ?? undefined}>
      <Input name={name} type={type} placeholder={field.placeholder ?? undefined} required={field.isRequired} />
    </Field>
  );
}
