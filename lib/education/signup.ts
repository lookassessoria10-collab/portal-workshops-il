// Cadastro público da IL Educação. Fechado por padrão: só abre com
// EDUCATION_SIGNUP_ENABLED=true, depois da aprovação dos termos e do aviso de privacidade.
// Contas que já existem continuam podendo entrar.
type Env = Record<string, string | undefined>;

export function isEducationSignupOpen(env: Env = process.env) {
  return env.EDUCATION_SIGNUP_ENABLED?.trim().toLowerCase() === "true";
}

export const signupClosedMessage = "O cadastro da IL Educação ainda não está aberto. Em breve, novidades por aqui.";
