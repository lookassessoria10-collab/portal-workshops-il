import { saveWorkshopAction, updateWorkshopAction } from "@/app/actions/admin";
import { WorkshopCoverUpload } from "@/components/internal/workshop-cover-upload";
import { normalizeWorkshopShiftOptions } from "@/lib/domain/workshop-shifts";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";

type WorkshopFormData = {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  fullDescription: string | null;
  categoryId: string | null;
  format: "presential" | "online";
  unitName: string | null;
  locationName: string | null;
  coverUrl: string | null;
  startsAt: string;
  endsAt: string;
  registrationOpensAt: string;
  registrationClosesAt: string;
  capacity: number;
  registrationLimit: number | null;
  shiftSelectionEnabled: boolean | null;
  shiftOptions: unknown;
  waitlistEnabled: boolean;
  publicCapacityEnabled: boolean;
  featured: boolean;
  status: "draft" | "scheduled" | "published" | "registrationClosed";
};

export function WorkshopForm({
  categories,
  workshop
}: {
  categories: Array<{ id: string; name: string }>;
  workshop?: WorkshopFormData | null;
}) {
  const isEditing = Boolean(workshop);
  const action = isEditing ? updateWorkshopAction : saveWorkshopAction;
  const shiftOptionsText = normalizeWorkshopShiftOptions(workshop?.shiftOptions)
    .map((option) => `${option.label} | ${option.capacity ?? ""}`)
    .join("\n");

  return (
    <form action={action} encType="multipart/form-data" className="surface grid gap-5 rounded-lg p-6">
      {workshop?.id && <input type="hidden" name="id" value={workshop.id} />}
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Título">
          <Input name="title" required defaultValue={workshop?.title ?? ""} />
        </Field>
        <Field label="Identificador da URL" help="Use apenas letras minúsculas, números e hifens. Exemplo: preenchimento-labial-feira">
          <Input
            name="slug"
            required
            pattern="[a-z0-9-]+"
            placeholder="workshop-exemplo"
            title="Use apenas letras minúsculas, números e hifens."
            defaultValue={workshop?.slug ?? ""}
          />
        </Field>
      </div>
      <Field label="Descrição curta">
        <Input name="shortDescription" required defaultValue={workshop?.shortDescription ?? ""} />
      </Field>
      <Field label="Descrição completa">
        <Textarea name="fullDescription" defaultValue={workshop?.fullDescription ?? ""} />
      </Field>
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Categoria">
          <Select name="categoryId" defaultValue={workshop?.categoryId ?? ""}>
            <option value="">Selecione</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Formato">
          <Select name="format" required defaultValue={workshop?.format ?? "presential"}>
            <option value="presential">Presencial</option>
            <option value="online">Online</option>
          </Select>
        </Field>
        <Field label="Situação">
          <Select name="status" defaultValue={workshop?.status ?? "draft"}>
            <option value="draft">Rascunho</option>
            <option value="scheduled">Programado</option>
            <option value="published">Publicado</option>
            {workshop?.status === "registrationClosed" && <option value="registrationClosed">Inscrições encerradas</option>}
          </Select>
        </Field>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Unidade" help="Digite a unidade responsável pelo workshop.">
          <Input
            name="unitName"
            placeholder="Ex.: IL Salvador"
            defaultValue={workshop?.unitName ?? ""}
            required
          />
        </Field>
        <Field label="Local" help="Informe o espaço, endereço ou referência do encontro.">
          <Input
            name="locationName"
            placeholder="Ex.: Hotel Example, Salvador - BA"
            defaultValue={workshop?.locationName ?? ""}
            required
          />
        </Field>
      </div>
      <WorkshopCoverUpload currentUrl={workshop?.coverUrl ?? null} />
      {workshop?.coverUrl && (
        <label className="flex gap-3 rounded-md bg-il-paper p-4 text-sm font-semibold text-il-black">
          <input type="checkbox" name="removeCover" />
          Remover imagem atual ao salvar
        </label>
      )}
      <Field label="URL pública alternativa da imagem">
        <Input
          name="coverUrl"
          type="url"
          placeholder="Use apenas se a imagem já estiver hospedada"
          defaultValue={workshop?.coverUrl ?? ""}
        />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Início">
          <Input name="startsAt" type="datetime-local" required defaultValue={toDateTimeLocal(workshop?.startsAt)} />
        </Field>
        <Field label="Término">
          <Input name="endsAt" type="datetime-local" required defaultValue={toDateTimeLocal(workshop?.endsAt)} />
        </Field>
        <Field label="Abertura das inscrições">
          <Input
            name="registrationOpensAt"
            type="datetime-local"
            required
            defaultValue={toDateTimeLocal(workshop?.registrationOpensAt)}
          />
        </Field>
        <Field label="Encerramento das inscrições">
          <Input
            name="registrationClosesAt"
            type="datetime-local"
            required
            defaultValue={toDateTimeLocal(workshop?.registrationClosesAt)}
          />
        </Field>
        <Field label="Capacidade de participantes confirmados">
          <Input name="capacity" type="number" min={1} defaultValue={workshop?.capacity ?? 30} required />
        </Field>
        <Field
          label="Limite total de inscrições"
          help="Ao atingir esse total, o portal encerra automaticamente novas inscrições."
        >
          <Input name="registrationLimit" type="number" min={1} defaultValue={workshop?.registrationLimit ?? 45} required />
        </Field>
      </div>
      <div className="grid gap-4 rounded-md border border-il-line bg-white p-4 text-sm">
        <label className="flex gap-3 font-semibold">
          <input type="checkbox" name="shiftSelectionEnabled" defaultChecked={workshop?.shiftSelectionEnabled ?? false} /> Exigir escolha de turno no formulário público
        </label>
        <Field
          label="Turnos e vagas"
          help="Informe um turno por linha no formato Turno | vagas. Ex.: Manhã | 20. Com dois turnos ativos, a opção Ambos os turnos aparece automaticamente para o cliente e no painel. A confirmação ocupa uma vaga em cada turno."
        >
          <Textarea name="shiftOptionsText" placeholder={`Manhã | 20\nTarde | 20`} defaultValue={shiftOptionsText} />
        </Field>
      </div>
      <div className="grid gap-3 rounded-md bg-il-paper p-4 text-sm">
        <label className="flex gap-3">
          <input type="checkbox" name="waitlistEnabled" defaultChecked={workshop?.waitlistEnabled ?? true} /> Usar lista de espera quando a capacidade de confirmados lotar
        </label>
        <label className="flex gap-3">
          <input type="checkbox" name="publicCapacityEnabled" defaultChecked={workshop?.publicCapacityEnabled ?? false} /> Exibir quantidade de vagas publicamente
        </label>
        <label className="flex gap-3">
          <input type="checkbox" name="featured" defaultChecked={workshop?.featured ?? false} /> Destaque na página inicial
        </label>
      </div>
      <Button type="submit">{isEditing ? "Salvar alterações" : "Salvar workshop"}</Button>
    </form>
  );
}

function toDateTimeLocal(value?: string | null) {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}
