export default function NoPermissionPage() {
  return (
    <div className="surface rounded-lg p-8">
      <h1 className="text-2xl font-black">Usuário sem permissão</h1>
      <p className="mt-2 text-neutral-600">Seu perfil não possui acesso a esta área ou ação.</p>
    </div>
  );
}
