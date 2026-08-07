import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { firstName } from "../utils";

export function renderMessageTemplate(
  template: string,
  values: Record<string, string | null | undefined>
) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}

export function buildWhatsappUrl(phone: string, message: string) {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function defaultConfirmationMessage(args: {
  fullName: string;
  workshopTitle: string;
  startsAt: string;
  venueName?: string | null;
  address?: string | null;
  protocol: string;
  collaboratorName?: string | null;
}) {
  const date = format(new Date(args.startsAt), "dd 'de' MMMM", { locale: ptBR });
  const time = format(new Date(args.startsAt), "HH:mm", { locale: ptBR });
  return renderMessageTemplate(
    "Olá, {primeiroNome}. Tudo bem? Aqui é da IL Distribuidora. Recebemos sua inscrição no workshop {tituloWorkshop}, que acontecerá em {data}, às {horario}, em {local}. Estamos entrando em contato para confirmar sua participação. Você poderá comparecer?",
    {
      nomeCompleto: args.fullName,
      primeiroNome: firstName(args.fullName),
      tituloWorkshop: args.workshopTitle,
      data: date,
      horario: time,
      local: args.venueName ?? "local informado no portal",
      endereco: args.address,
      protocolo: args.protocol,
      nomeColaborador: args.collaboratorName
    }
  );
}
