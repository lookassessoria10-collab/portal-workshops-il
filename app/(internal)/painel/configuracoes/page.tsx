import { InternalShell } from "@/components/internal/internal-shell";
import { requireProfile } from "@/lib/auth";

export default async function SettingsPage() {
  const profile = await requireProfile("manageSettings");
  return (
    <InternalShell profile={profile}>
      <h1 className="text-3xl font-black">Configurações</h1>
      <div className="surface mt-6 rounded-lg p-6">
        <p className="text-neutral-700">
          Configure dados institucionais, política de privacidade, mensagens, retenção de dados e proteção
          contra envios automatizados pela tabela appSettings ou por uma tela administrativa estendida.
        </p>
      </div>
    </InternalShell>
  );
}
