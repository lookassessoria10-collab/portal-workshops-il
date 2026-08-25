import { MessageCircle } from "lucide-react";
import { openWhatsappAction, updateRegistrationStatusAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Select, Input } from "@/components/ui/field";

const statuses = [
  ["new", "Nova"],
  ["awaitingContact", "Aguardando contato"],
  ["contacted", "Contato realizado"],
  ["awaitingResponse", "Aguardando resposta"],
  ["confirmed", "Confirmada"],
  ["waitlisted", "Lista de espera"],
  ["cancelledByParticipant", "Cancelada pelo participante"],
  ["cancelledByTeam", "Cancelada pela equipe"],
  ["present", "Presente"],
  ["absent", "Não compareceu"],
  ["invalid", "Inscrição inválida"]
];

export function RegistrationsTable({ registrations }: { registrations: any[] }) {
  if (!registrations.length) {
    return (
      <div className="surface rounded-lg p-8 text-center">
        <h2 className="text-xl font-black">Nenhuma inscrição encontrada</h2>
        <p className="mt-2 text-neutral-600">Novas inscrições aparecerão aqui assim que forem enviadas pelo portal.</p>
      </div>
    );
  }

  return (
    <div className="surface overflow-hidden rounded-lg">
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-il-black text-white">
            <tr>
              {["Nome", "WhatsApp", "Workshop", "Turno", "Cidade", "Situação", "Último contato", "Ações"].map((header) => (
                <th key={header} className="px-4 py-3 font-bold">{header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {registrations.map((registration) => (
              <tr key={registration.id} className="border-t border-il-line align-top">
                <td className="px-4 py-3">
                  <strong>{registration.fullName}</strong>
                  <p className="text-xs text-neutral-500">{registration.protocol}</p>
                </td>
                <td className="px-4 py-3">{registration.whatsapp}</td>
                <td className="px-4 py-3">{registration.workshop?.title}</td>
                <td className="px-4 py-3">{registration.selectedShift ?? "-"}</td>
                <td className="px-4 py-3">{registration.city}</td>
                <td className="px-4 py-3">{registration.status}</td>
                <td className="px-4 py-3">{registration.lastContactAt ? new Date(registration.lastContactAt).toLocaleString("pt-BR") : "Pendente"}</td>
                <td className="px-4 py-3">
                  <div className="grid min-w-64 gap-2">
                    <form action={openWhatsappAction}>
                      <input type="hidden" name="registrationId" value={registration.id} />
                      <Button type="submit" variant="secondary" className="w-full">
                        <MessageCircle className="h-4 w-4" />
                        Abrir conversa
                      </Button>
                    </form>
                    <form action={updateRegistrationStatusAction} className="grid gap-2">
                      <input type="hidden" name="registrationId" value={registration.id} />
                      <Select name="status" defaultValue={registration.status}>
                        {statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </Select>
                      <Input name="note" placeholder="Observação opcional" />
                      <Button type="submit">Registrar resultado</Button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid gap-4 p-4 md:hidden">
        {registrations.map((registration) => (
          <div key={registration.id} className="rounded-md border border-il-line p-4">
            <strong>{registration.fullName}</strong>
            <p className="text-sm text-neutral-600">{registration.workshop?.title}</p>
            <p className="mt-2 text-sm">{registration.whatsapp} · {registration.city}</p>
            {registration.selectedShift && <p className="mt-1 text-sm">Turno: {registration.selectedShift}</p>}
            <p className="mt-1 text-sm font-bold">{registration.status}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
