"use client";

import { useState, useTransition, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  GripVertical,
  MapPin,
  MessageCircle,
  Phone,
  Trash2
} from "lucide-react";
import {
  deleteRegistrationAction,
  openWhatsappAction,
  updateRegistrationDetailsAction
} from "@/app/actions/admin";
import { updateRegistrationStatusWithWaitlistAction } from "@/app/actions/registration-status";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import {
  canTransitionRegistrationStatus,
  registrationCrmColumns,
  registrationStatusLabels,
  registrationStatusOptions,
  type RegistrationStatus
} from "@/lib/domain/registration-status";
import { getActiveWorkshopShiftOptions } from "@/lib/domain/workshop-shifts";
import { cn } from "@/lib/utils";

type WorkshopSummary = {
  id: string;
  title: string;
  startsAt?: string;
  locationName?: string | null;
  unitName?: string | null;
  venue?: { name: string; address: string | null } | { name: string; address: string | null }[] | null;
  shiftSelectionEnabled?: boolean | null;
  shiftOptions?: unknown;
};

export type AdminRegistration = {
  id: string;
  protocol: string;
  fullName: string;
  whatsapp: string;
  email: string | null;
  profession: string;
  city: string;
  state: string;
  selectedShift: string | null;
  status: RegistrationStatus;
  source: string | null;
  lastContactAt: string | null;
  checkedInAt: string | null;
  createdAt: string;
  workshop: WorkshopSummary | WorkshopSummary[] | null;
};

type CampaignSelection = { id: string; updatedAt: string; details: Record<string, string>; disabled: boolean };

export function RegistrationsBoard({ registrations, campaign }: { registrations: AdminRegistration[]; campaign?: CampaignSelection }) {
  const router = useRouter();
  const [cards, setCards] = useState(registrations);
  const [syncedRegistrations, setSyncedRegistrations] = useState(registrations);
  const [error, setError] = useState("");
  const [movingId, setMovingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Quando o servidor envia uma lista nova, ela substitui o estado local (sem efeito extra).
  if (registrations !== syncedRegistrations) {
    setSyncedRegistrations(registrations);
    setCards(registrations);
  }

  function moveRegistration(registrationId: string, targetStatus: RegistrationStatus, note = "") {
    const registration = cards.find((card) => card.id === registrationId);
    if (!registration || registration.status === targetStatus || isPending) return;
    if (!canTransitionRegistrationStatus(registration.status, targetStatus)) {
      setError("Essa inscrição precisa ser reaberta como Nova antes de seguir para outra etapa.");
      return;
    }

    const previousCards = cards;
    setError("");
    setMovingId(registrationId);
    setCards((current) => current.map((card) => (
      card.id === registrationId ? { ...card, status: targetStatus } : card
    )));

    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.set("registrationId", registrationId);
        formData.set("status", targetStatus);
        const trimmedNote = note.trim();
        if (trimmedNote) formData.set("note", trimmedNote);
        const result = await updateRegistrationStatusWithWaitlistAction(formData);
        if (!result.ok) {
          setCards(previousCards);
          setError(result.message);
          return;
        }
        setCards((current) => current.map((card) => (
          card.id === registrationId ? { ...card, status: result.status } : card
        )));
        if (result.message) setError(result.message);
        router.refresh();
      } catch {
        setCards(previousCards);
        setError("Não foi possível alterar a situação do contato. Tente novamente.");
      } finally {
        setMovingId(null);
      }
    });
  }

  function handleDrop(event: DragEvent<HTMLDivElement>, targetStatus: RegistrationStatus) {
    event.preventDefault();
    const registrationId = event.dataTransfer.getData("text/plain");
    if (registrationId) moveRegistration(registrationId, targetStatus);
  }

  if (!cards.length) {
    return (
      <div className="surface rounded-lg p-10 text-center">
        <h2 className="text-xl font-black">Nenhuma inscrição encontrada</h2>
        <p className="mt-2 text-neutral-600">Ajuste a busca ou aguarde novas inscrições pelo portal.</p>
      </div>
    );
  }

  return (
    <section aria-labelledby="crm-title">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="crm-title" className="text-xl font-black">Fluxo de atendimento</h2>
          <p className="mt-1 text-sm text-neutral-600">Arraste os cartões entre as colunas ou altere a situação pelo menu do contato.</p>
        </div>
        <span className="rounded-md border border-il-line bg-white px-3 py-2 text-sm font-bold">
          {cards.length} {cards.length === 1 ? "contato" : "contatos"}
        </span>
      </div>

      {error ? (
        <div role="alert" className="mb-4 rounded-md border border-il-black bg-white px-4 py-3 text-sm font-semibold">
          {error}
        </div>
      ) : null}

      <div className="overflow-x-auto pb-5">
        <div className="flex min-w-max items-start gap-4">
          {registrationCrmColumns.map((column) => {
            const columnCards = cards.filter((card) => column.statuses.includes(card.status));
            return (
              <div
                key={column.key}
                className="flex h-[calc(100vh-13rem)] min-h-[28rem] w-72 shrink-0 flex-col overflow-hidden rounded-lg border border-il-line bg-il-mist"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => handleDrop(event, column.dropStatus)}
              >
                <header className="shrink-0 border-b border-il-line bg-white px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-black">{column.title}</h3>
                    <span className="inline-flex min-w-7 items-center justify-center rounded-md bg-il-black px-2 py-1 text-xs font-bold text-white">
                      {columnCards.length}
                    </span>
                  </div>
                  <p className="mt-1 min-h-8 text-xs leading-4 text-neutral-600">{column.description}</p>
                </header>

                <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto overscroll-contain p-3 pr-2">
                  {columnCards.length ? columnCards.map((registration) => (
                    <RegistrationCard
                      key={registration.id}
                      registration={registration}
                      campaign={campaign}
                      isMoving={movingId === registration.id}
                      onStatusChange={moveRegistration}
                    />
                  )) : (
                    <div className="rounded-md border border-dashed border-neutral-300 px-3 py-6 text-center text-xs text-neutral-500">
                      Arraste um contato para esta etapa
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function RegistrationCard({
  registration,
  campaign,
  isMoving,
  onStatusChange
}: {
  registration: AdminRegistration;
  campaign?: CampaignSelection;
  isMoving: boolean;
  onStatusChange: (registrationId: string, targetStatus: RegistrationStatus, note?: string) => void;
}) {
  const [statusNote, setStatusNote] = useState("");
  const workshop = Array.isArray(registration.workshop) ? registration.workshop[0] : registration.workshop;
  const shiftOptions = getActiveWorkshopShiftOptions(workshop?.shiftSelectionEnabled, workshop?.shiftOptions);
  const lastContact = registration.lastContactAt
    ? new Date(registration.lastContactAt).toLocaleString("pt-BR")
    : "Contato pendente";

  return (
    <article
      className={cn(
        "rounded-lg border border-il-line bg-white p-3 shadow-sm transition",
        isMoving && "opacity-55"
      )}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          draggable={!isMoving}
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", registration.id);
          }}
          title="Arrastar contato"
          aria-label={`Arrastar ${registration.fullName}`}
          className={cn(
            "focus-ring mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-neutral-400",
            isMoving ? "cursor-wait" : "cursor-grab active:cursor-grabbing"
          )}
        >
          <GripVertical aria-hidden="true" className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1">
          <h4 className="break-words text-sm font-black leading-5">{registration.fullName}</h4>
          <p className="mt-0.5 truncate text-xs text-neutral-500">{registration.protocol}</p>
        </div>
      </div>

      <div className="mt-3 grid gap-2 text-xs text-neutral-700">
        <p className="flex items-start gap-2">
          <Phone aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="break-all font-semibold">{registration.whatsapp}</span>
        </p>
        <p className="flex items-start gap-2">
          <MapPin aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{registration.city}</span>
        </p>
        {registration.selectedShift && (
          <p className="font-semibold text-il-black">Turno: {registration.selectedShift}</p>
        )}
        <p className="line-clamp-2 font-semibold text-il-black">{workshop?.title ?? "Workshop não informado"}</p>
      </div>

      <div className="mt-3 border-t border-il-line pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-md bg-il-cream px-2 py-1 text-[11px] font-bold">
            {registrationStatusLabels[registration.status]}
          </span>
          <span className="text-right text-[10px] leading-4 text-neutral-500">{lastContact}</span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
        <form action={openWhatsappAction}>
          <input type="hidden" name="registrationId" value={registration.id} />
          <input type="hidden" name="campaignId" value={campaign?.id ?? ""} />
          <input type="hidden" name="campaignUpdatedAt" value={campaign?.updatedAt ?? ""} />
          {Object.entries(campaign?.details ?? {}).map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
          <Button type="submit" variant="secondary" disabled={campaign?.disabled} className="min-h-9 w-full px-3 py-1.5 text-xs">
            <MessageCircle className="h-4 w-4" />
            WhatsApp
          </Button>
        </form>
        <form
          action={deleteRegistrationAction}
          onSubmit={(event) => {
            if (!window.confirm(`Excluir ${registration.fullName} das inscrições? O histórico ficará preservado.`)) {
              event.preventDefault();
            }
          }}
        >
          <input type="hidden" name="registrationId" value={registration.id} />
          <Button
            type="submit"
            variant="ghost"
            title="Excluir contato"
            aria-label={`Excluir ${registration.fullName}`}
            className="min-h-9 w-9 px-0 py-0"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </form>
      </div>

      <details className="mt-2 border-t border-il-line pt-2">
        <summary className="focus-ring flex min-h-9 cursor-pointer list-none items-center justify-between rounded-md px-2 text-xs font-bold hover:bg-il-mist">
          Editar inscrição
          <ChevronDown className="h-4 w-4" />
        </summary>
        <form action={updateRegistrationDetailsAction} className="mt-2 grid gap-2 border-t border-il-line pt-2">
          <input type="hidden" name="registrationId" value={registration.id} />
          <Input name="fullName" defaultValue={registration.fullName} placeholder="Nome completo" className="min-h-9 text-xs" required />
          <Input name="whatsapp" defaultValue={registration.whatsapp} placeholder="WhatsApp" className="min-h-9 text-xs" required />
          <Input name="email" type="email" defaultValue={registration.email ?? ""} placeholder="E-mail" className="min-h-9 text-xs" />
          <Input name="profession" defaultValue={registration.profession} placeholder="Profissão" className="min-h-9 text-xs" required />
          <div className="grid grid-cols-[1fr_4rem] gap-2">
            <Input name="city" defaultValue={registration.city} placeholder="Cidade" className="min-h-9 text-xs" required />
            <Input name="state" defaultValue={registration.state} placeholder="UF" maxLength={2} className="min-h-9 text-xs uppercase" required />
          </div>
          {shiftOptions.length > 0 && (
            <Select name="selectedShift" defaultValue={registration.selectedShift ?? ""} className="min-h-9 text-xs" required>
              <option value="">Selecione o turno</option>
              {shiftOptions.map((shift) => (
                <option key={shift.label} value={shift.label}>
                  {shift.label}
                </option>
              ))}
            </Select>
          )}
          <Button type="submit" className="min-h-9 px-3 py-1.5 text-xs">Salvar dados</Button>
        </form>
      </details>

      <details className="mt-2 border-t border-il-line pt-2">
        <summary className="focus-ring flex min-h-9 cursor-pointer list-none items-center justify-between rounded-md px-2 text-xs font-bold hover:bg-il-mist">
          Alterar situação
          <ChevronDown className="h-4 w-4" />
        </summary>
        <form onSubmit={(event) => event.preventDefault()} className="mt-2 grid gap-2 border-t border-il-line pt-2">
          <Input
            name="note"
            value={statusNote}
            onChange={(event) => setStatusNote(event.currentTarget.value)}
            placeholder="Observação opcional"
            className="min-h-9 text-xs"
          />
          <div className="grid gap-1">
            {registrationStatusOptions.map((option) => {
              const disabled = option.value === registration.status
                || !canTransitionRegistrationStatus(registration.status, option.value)
                || isMoving;
              return (
                <button
                  key={option.value}
                  type="button"
                  name="status"
                  value={option.value}
                  disabled={disabled}
                  onClick={() => onStatusChange(registration.id, option.value, statusNote)}
                  className="focus-ring min-h-8 rounded-md border border-il-line bg-white px-2 py-1 text-left text-xs font-semibold hover:border-il-black hover:bg-il-mist disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </form>
      </details>
    </article>
  );
}
