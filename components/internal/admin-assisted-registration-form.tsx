"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { UserPlus } from "lucide-react";
import {
  createAdminAssistedRegistrationAction,
  type AdminAssistedRegistrationState
} from "@/app/actions/admin-assisted-registration";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { getActiveWorkshopShiftOptions } from "@/lib/domain/workshop-shifts";

type WorkshopOption = {
  id: string;
  title: string;
  shiftSelectionEnabled?: boolean | null;
  shiftOptions?: unknown;
};

const initialState: AdminAssistedRegistrationState = {};

export function AdminAssistedRegistrationForm({ workshops }: { workshops: WorkshopOption[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, isPending] = useActionState(createAdminAssistedRegistrationAction, initialState);
  const [selectedWorkshopId, setSelectedWorkshopId] = useState(workshops[0]?.id ?? "");
  const selectedWorkshop = workshops.find((workshop) => workshop.id === selectedWorkshopId);
  const shiftOptions = useMemo(
    () => getActiveWorkshopShiftOptions(selectedWorkshop?.shiftSelectionEnabled, selectedWorkshop?.shiftOptions),
    [selectedWorkshop?.shiftOptions, selectedWorkshop?.shiftSelectionEnabled]
  );

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state.ok]);

  return (
    <section className="surface mb-6 rounded-lg p-4" aria-labelledby="admin-registration-title">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-il-line pb-3">
        <div>
          <h2 id="admin-registration-title" className="inline-flex items-center gap-2 text-lg font-black">
            <UserPlus className="h-4 w-4" />
            Inscrição pelo admin
          </h2>
          <p className="mt-1 text-sm text-neutral-600">Cadastre aluno manualmente quando houver problema no link público.</p>
        </div>
        <span className="rounded-md bg-il-mist px-3 py-2 text-xs font-bold text-il-black">Cadastro manual</span>
      </div>

      <form ref={formRef} action={formAction} className="grid gap-4">
        {state.message ? (
          <div
            role="status"
            className="rounded-md border border-il-line bg-white px-4 py-3 text-sm font-semibold text-il-black"
          >
            {state.message}
          </div>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-3">
          <Field label="Workshop" error={state.fieldErrors?.workshopId?.[0]}>
            <Select
              name="workshopId"
              required
              value={selectedWorkshopId}
              onChange={(event) => setSelectedWorkshopId(event.currentTarget.value)}
            >
              {workshops.length ? null : <option value="">Nenhum workshop disponível</option>}
              {workshops.map((workshop) => (
                <option key={workshop.id} value={workshop.id}>
                  {workshop.title}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Turno"
            error={state.fieldErrors?.selectedShift?.[0]}
            help={shiftOptions.length ? undefined : "Disponível quando o workshop exige turno."}
          >
            <Select name="selectedShift" required={shiftOptions.length > 0} disabled={!shiftOptions.length} defaultValue="">
              <option value="">{shiftOptions.length ? "Selecione" : "Sem turno"}</option>
              {shiftOptions.map((shift) => (
                <option key={shift.label} value={shift.label}>
                  {shift.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Situação inicial">
            <Select name="status" defaultValue="new">
              <option value="new">Nova</option>
              <option value="confirmed">Confirmada</option>
              <option value="waitlisted">Lista de espera</option>
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <Field label="Nome completo" error={state.fieldErrors?.fullName?.[0]}>
            <Input name="fullName" required placeholder="Nome do aluno" />
          </Field>
          <Field label="WhatsApp" error={state.fieldErrors?.whatsapp?.[0]}>
            <Input name="whatsapp" required placeholder="DDD + número" inputMode="tel" />
          </Field>
          <Field label="E-mail" error={state.fieldErrors?.email?.[0]}>
            <Input name="email" type="email" placeholder="Opcional" />
          </Field>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_1fr_6rem]">
          <Field label="Profissão" error={state.fieldErrors?.profession?.[0]}>
            <Input name="profession" required placeholder="Profissão" />
          </Field>
          <Field label="Cidade" error={state.fieldErrors?.city?.[0]}>
            <Input name="city" required placeholder="Cidade" />
          </Field>
          <Field label="UF" error={state.fieldErrors?.state?.[0]}>
            <Input name="state" required maxLength={2} className="uppercase" placeholder="BA" />
          </Field>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-neutral-600">
            O cadastro entra direto no CRM e não usa o limite público de vagas.
          </p>
          <Button type="submit" disabled={isPending || !workshops.length}>
            <UserPlus className="h-4 w-4" />
            {isPending ? "Cadastrando..." : "Cadastrar inscrição"}
          </Button>
        </div>
      </form>
    </section>
  );
}
