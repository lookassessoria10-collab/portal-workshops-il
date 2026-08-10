import { saveWorkshopAction, updateWorkshopAction } from "@/app/actions/admin";
import { WorkshopCoverUpload } from "@/components/internal/workshop-cover-upload";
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
  unitId: string | null;
  venueId: string | null;
  coverUrl: string | null;
  startsAt: string;
  endsAt: string;
  registrationOpensAt: string;
  registrationClosesAt: string;
  capacity: number;
  registrationLimit: number | null;
  waitlistEnabled: boolean;
  publicCapacityEnabled: boolean;
  featured: boolean;
  status: "draft" | "scheduled" | "published";
};

export function WorkshopForm({
  categories,
  units,
  venues,
  workshop
}: {
  categories: Array<{ id: string; name: string }>;
  units: Array<{ id: string; name: string; city: string }>;
  venues: Array<{ id: string; name: string; city: string }>;
  workshop?: WorkshopFormData | null;
}) {
  const isEditing = Boolean(workshop);
  const action = isEditing ? updateWorkshopAction : saveWorkshopAction;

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
          </Select>
        </Field>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Unidade">
          <Select name="unitId" defaultValue={workshop?.unitId ?? ""}>
            <option value="">Selecione</option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.name} - {unit.city}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Local">
          <Select name="venueId" defaultValue={workshop?.venueId ?? ""}>
            <option value="">Selecione</option>
            {venues.map((venue) => (
              <option key={venue.id} value={venue.id}>
                {venue.name} - {venue.city}
              </option>
            ))}
          </Select>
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
        <Field label="Capacidade">
          <Input name="capacity" type="number" min={1} defaultValue={workshop?.capacity ?? 30} required />
        </Field>
        <Field label="Limite de inscrições">
          <Input name="registrationLimit" type="number" min={1} defaultValue={workshop?.registrationLimit ?? 45} required />
        </Field>
      </div>
      <div className="grid gap-3 rounded-md bg-il-paper p-4 text-sm">
        <label className="flex gap-3">
          <input type="checkbox" name="waitlistEnabled" defaultChecked={workshop?.waitlistEnabled ?? true} /> Lista de espera ativada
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
