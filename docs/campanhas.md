# Campanhas de WhatsApp

Na tela **Inscrições**, escolha uma campanha acima das colunas de atendimento, preencha os detalhes solicitados e confira a prévia para um contato. Os botões WhatsApp dos cartões usam essa campanha; o envio continua manual no WhatsApp.

Modelos padrão: confirmação (texto anterior), lembrete, aviso, cancelamento e mudança de horário. Administradores podem criar modelos, personalizar uma cópia e editar modelos salvos. A equipe com acesso a inscrições pode usar os modelos. Ao recarregar ou trocar filtros, a seleção volta à confirmação.

Campos disponíveis: primeiroNome, nomeCompleto, tituloWorkshop, data, horario, local, endereco, protocolo, nomeColaborador, turno, aviso, motivo e novoHorario. Use chaves, por exemplo: Olá, {primeiroNome}. Cada mensagem usa os dados do workshop em que o contato se inscreveu: {data} e {horario} são exatamente os cadastrados no workshop (os mesmos exibidos no portal), {local} mostra "local - unidade" como no portal e {endereco} mostra o local/endereço cadastrado.

Modelos ficam na tabela existente messageTemplates. Não é necessário executar SQL, seed ou migração; nenhum inscrito é recadastrado ou alterado ao salvar modelos. Abrir WhatsApp conserva o comportamento existente: registra abertura e atualiza lastContactAt, sem alterar a situação da inscrição. A abertura não comprova envio da mensagem.

Edições concorrentes são verificadas por updatedAt. Se outro administrador editar um modelo, atualize a página e confira a mensagem antes de continuar. Falhas de salvamento mantêm o texto em edição. Se a leitura dos modelos salvos falhar, os padrões continuam disponíveis e um aviso é exibido.

Validação: testes de personalização, fuso, codificação do link, campos obrigatórios, autorização, salvamento isolado, concorrência, interface e ação WhatsApp; testes existentes de inscrições e turnos; TypeScript e build de produção. Conferência visual local com dados fictícios. O banco de produção não foi modificado durante o desenvolvimento.

Reversão: reverter o commit de código. Os modelos já salvos podem permanecer na tabela sem afetar a versão anterior do portal.
