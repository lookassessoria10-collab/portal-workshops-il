import { saveWorkshopAction } from "@/app/actions/admin";
import { WorkshopCoverUpload } from "@/components/internal/workshop-cover-upload";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";

export function WorkshopForm({
  categories,
  units,
  venues
}: {
  categories: Array<{ id: string; name: string }>;
  units: Array<{ id: string; name: string; city: string }>;
  venues: Array<{ id: string; name: string; city: string }>;
}) {
  return (
    <form action={saveWorkshopAction} encType="multipart/form-data" className="surface grid gap-5 rounded-lg p-6">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Título">
          <Input name="title" required />
        </Field>
        <Field label="Identificador da URL" help="Use apenas letras minusculas, numeros e hifens. Exemplo: preenchimento-labial-feira">
          <Input
            name="slug"
            required
            pattern="[a-z0-9-]+"
            placeholder="workshop-exemplo"
            title="Use apenas letras minusculas, numeros e hifens."
          />
        </Field>
      </div>
      <Field label="Descrição curta">
        <Input name="shortDescription" required />
      </Field>
      <Field label="Descrição completa">
        <Textarea name="fullDescription" />
      </Field>
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Categoria">
          <Select name="categoryId">
            <option value="">Selecione</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Formato">
          <Select name="format" required>
            <option value="presential">Presencial</option>
            <option value="online">Online</option>
          </Select>
        </Field>
        <Field label="Situação">
          <Select name="status" defaultValue="draft">
            <option value="draft">Rascunho</option>
            <option value="scheduled">Programado</option>
            <option value="published">Publicado</option>
          </Select>
        </Field>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Unidade">
          <Select name="unitId">
            <option value="">Selecione</option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.name} - {unit.city}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Local">
          <Select name="venueId">
            <option value="">Selecione</option>
            {venues.map((venue) => (
              <option key={venue.id} value={venue.id}>
                {venue.name} - {venue.city}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <WorkshopCoverUpload />
      <Field label="URL pública alternativa da imagem">
        <Input name="coverUrl" type="url" placeholder="Use apenas se a imagem já estiver hospedada" />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Início">
          <Input name="startsAt" type="datetime-local" required />
        </Field>
        <Field label="Término">
          <Input name="endsAt" type="datetime-local" required />
        </Field>
        <Field label="Abertura das inscrições">
          <Input name="registrationOpensAt" type="datetime-local" required />
        </Field>
        <Field label="Encerramento das inscrições">
          <Input name="registrationClosesAt" type="datetime-local" required />
        </Field>
        <Field label="Capacidade">
          <Input name="capacity" type="number" min={1} defaultValue={30} required />
        </Field>
        <Field label="Limite de inscrições">
          <Input name="registrationLimit" type="number" min={1} defaultValue={45} required />
        </Field>
      </div>
      <div className="grid gap-3 rounded-md bg-il-paper p-4 text-sm">
        <label className="flex gap-3">
          <input type="checkbox" name="waitlistEnabled" defaultChecked /> Lista de espera ativada
        </label>
        <label className="flex gap-3">
          <input type="checkbox" name="publicCapacityEnabled" /> Exibir quantidade de vagas publicamente
        </label>
        <label className="flex gap-3">
          <input type="checkbox" name="featured" /> Destaque na página inicial
        </label>
      </div>
      <Button type="submit">Salvar workshop</Button>
    </form>
  );
}
