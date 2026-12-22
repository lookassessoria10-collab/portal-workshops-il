import { describe, expect, it } from "vitest";
import { hasPermission } from "../lib/domain/permissions";
import { hasEducationPermission } from "../lib/education/permissions";
import { activeGrants, evaluateExperienceAccess, isGrantActive, type AccessGrant } from "../lib/education/access";
import { availableTransitions, canTransition, isEditableStatus } from "../lib/education/editorial";
import {
  buildInvitationUrl,
  generateInvitationToken,
  hashInvitationToken,
  normalizeInvitationToken,
  parseRedeemResult,
  redeemMessages
} from "../lib/education/invitations";
import {
  educationOnboardingSchema,
  educationSignUpSchema,
  invitationCreateSchema,
  safeEducationRedirect,
  studyPreferencesSchema
} from "../lib/education/schemas";

const now = new Date("2026-12-07T12:00:00Z");
const grant = (overrides: Partial<AccessGrant> = {}): AccessGrant => ({
  id: "g1",
  source: "invitation",
  scopeType: "allPremium",
  scopeId: null,
  startsAt: "2026-12-01T00:00:00Z",
  endsAt: "2026-12-31T00:00:00Z",
  revokedAt: null,
  ...overrides
});
const premium = { id: "exp-1", accessLevel: "premium" as const, categoryId: "cat-1" };

describe("permissões educacionais separadas do painel", () => {
  it("papéis educacionais não concedem permissões do portal", () => {
    for (const role of ["educationAdmin", "educationEditor", "technicalReviewer", "student"]) {
      // @ts-expect-error papéis educacionais não existem no tipo Role do painel
      expect(hasPermission(role, "manageRegistrations")).toBe(false);
    }
  });
  it("papéis do portal não concedem permissões educacionais", () => {
    expect(hasEducationPermission(["admin"], "publishExperiences")).toBe(false);
    expect(hasEducationPermission(["editor"], "editExperiences")).toBe(false);
  });
  it("aplica menor privilégio por papel", () => {
    expect(hasEducationPermission(["technicalReviewer"], "reviewExperiences")).toBe(true);
    expect(hasEducationPermission(["technicalReviewer"], "editExperiences")).toBe(false);
    expect(hasEducationPermission(["technicalReviewer"], "manageStudents")).toBe(false);
    expect(hasEducationPermission(["educationEditor"], "publishExperiences")).toBe(false);
    expect(hasEducationPermission(["educationEditor"], "manageInvitations")).toBe(false);
    expect(hasEducationPermission(["educationAdmin"], "manageInvitations")).toBe(true);
    expect(hasEducationPermission([], "viewEducationPanel")).toBe(false);
  });
});

describe("acesso por benefícios", () => {
  it("conteúdo público dispensa conta; gratuito exige aluno ativo", () => {
    expect(evaluateExperienceAccess({ ...premium, accessLevel: "public" }, null, [], now).allowed).toBe(true);
    expect(evaluateExperienceAccess({ ...premium, accessLevel: "free" }, null, [], now)).toEqual({ allowed: false, reason: "inactiveStudent" });
    expect(evaluateExperienceAccess({ ...premium, accessLevel: "free" }, { status: "active" }, [], now).allowed).toBe(true);
    expect(evaluateExperienceAccess({ ...premium, accessLevel: "free" }, { status: "suspended" }, [], now).allowed).toBe(false);
  });
  it("premium exige benefício válido no período", () => {
    expect(evaluateExperienceAccess(premium, { status: "active" }, [], now).reason).toBe("premiumRequired");
    expect(evaluateExperienceAccess(premium, { status: "active" }, [grant()], now)).toEqual({ allowed: true, reason: "grant", grantId: "g1" });
  });
  it("expiração, revogação e início futuro bloqueiam", () => {
    expect(isGrantActive(grant({ endsAt: "2026-12-07T12:00:00Z" }), now)).toBe(false);
    expect(isGrantActive(grant({ revokedAt: "2026-12-05T00:00:00Z" }), now)).toBe(false);
    expect(isGrantActive(grant({ startsAt: "2026-12-08T00:00:00Z" }), now)).toBe(false);
    expect(isGrantActive(grant({ endsAt: null }), now)).toBe(true);
  });
  it("respeita o escopo do benefício e permite acessos simultâneos", () => {
    const other = grant({ id: "g2", scopeType: "experience", scopeId: "exp-2" });
    const category = grant({ id: "g3", scopeType: "category", scopeId: "cat-1" });
    expect(evaluateExperienceAccess(premium, { status: "active" }, [other], now).allowed).toBe(false);
    expect(evaluateExperienceAccess(premium, { status: "active" }, [other, category], now)).toMatchObject({ allowed: true, grantId: "g3" });
  });
  it("suspensão prevalece sobre benefício válido", () => {
    expect(evaluateExperienceAccess(premium, { status: "suspended" }, [grant()], now).allowed).toBe(false);
  });
  it("ordena acessos ativos pelo vencimento", () => {
    const list = activeGrants([grant({ id: "sem-fim", endsAt: null }), grant({ id: "logo", endsAt: "2026-12-09T00:00:00Z" }), grant({ id: "revogado", revokedAt: "2026-12-01T00:00:00Z" })], now);
    expect(list.map((item) => item.id)).toEqual(["logo", "sem-fim"]);
  });
});

describe("fluxo editorial", () => {
  const base = { roles: ["educationEditor"], actorId: "u1", authorId: "u1" };
  it("editor envia para revisão mas não aprova nem publica", () => {
    expect(canTransition({ ...base, from: "draft", to: "inReview" }).allowed).toBe(true);
    expect(canTransition({ ...base, from: "inReview", to: "approved" }).allowed).toBe(false);
    expect(canTransition({ ...base, from: "approved", to: "published" }).allowed).toBe(false);
  });
  it("revisor não aprova a própria versão e precisa justificar ajustes", () => {
    const reviewer = { roles: ["technicalReviewer"], actorId: "r1" };
    expect(canTransition({ ...reviewer, authorId: "r1", from: "inReview", to: "approved" })).toMatchObject({ allowed: false });
    expect(canTransition({ ...reviewer, authorId: "u1", from: "inReview", to: "approved" }).allowed).toBe(true);
    expect(canTransition({ ...reviewer, authorId: "u1", from: "inReview", to: "changesRequested", note: " " }).allowed).toBe(false);
    expect(canTransition({ ...reviewer, authorId: "u1", from: "inReview", to: "changesRequested", note: "Rever referência" }).allowed).toBe(true);
  });
  it("não existe atalho de rascunho para publicado", () => {
    expect(canTransition({ roles: ["educationAdmin"], actorId: "a", authorId: "u", from: "draft", to: "published" }).allowed).toBe(false);
    expect(availableTransitions({ roles: ["educationAdmin"], actorId: "a", authorId: "u", from: "approved" })).toEqual(["published", "archived"]);
  });
  it("publicação direta vale só para admin com a permissão individual e só para publicar", () => {
    const admin = { roles: ["educationAdmin"], actorId: "a", authorId: "a", canPublishDirectly: true };
    for (const from of ["draft", "changesRequested", "inReview"] as const) expect(canTransition({ ...admin, from, to: "published" }).allowed).toBe(true);
    expect(canTransition({ ...admin, from: "archived", to: "published" }).allowed).toBe(false);
    expect(canTransition({ ...admin, from: "inReview", to: "approved" }).allowed).toBe(false);
    expect(canTransition({ ...admin, canPublishDirectly: false, from: "draft", to: "published" }).allowed).toBe(false);
    expect(canTransition({ ...admin, roles: ["educationEditor"], from: "draft", to: "published" }).allowed).toBe(false);
    expect(availableTransitions({ ...admin, from: "draft" })).toEqual(["inReview", "published"]);
  });
  it("somente rascunho e ajustes são editáveis", () => {
    expect(isEditableStatus("draft")).toBe(true);
    expect(isEditableStatus("changesRequested")).toBe(true);
    expect(isEditableStatus("approved")).toBe(false);
    expect(isEditableStatus("published")).toBe(false);
  });
});

describe("convites", () => {
  it("gera tokens de 256 bits únicos e em formato de URL", () => {
    const tokens = new Set(Array.from({ length: 50 }, generateInvitationToken));
    expect(tokens.size).toBe(50);
    for (const token of tokens) expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
  it("hash SHA-256 idêntico ao calculado no PostgreSQL", () => {
    // select encode(sha256(convert_to('convite-teste-valido-0001','UTF8')),'hex')
    expect(hashInvitationToken("convite-teste-valido-0001")).toBe("e3b4ab41981cd881d79425a8d251da9871612427bb772f1429d516a474c75af3");
    expect(hashInvitationToken("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
  it("normaliza e rejeita entradas inválidas", () => {
    expect(normalizeInvitationToken("  abcdefghijklmnopqrstuvwxyz012345  ")).toBe("abcdefghijklmnopqrstuvwxyz012345");
    expect(normalizeInvitationToken("curto")).toBeNull();
    expect(normalizeInvitationToken("tem espaço no meio do token 123")).toBeNull();
    expect(normalizeInvitationToken("<script>alert(1)</script>xxxxxxx")).toBeNull();
    expect(normalizeInvitationToken(undefined)).toBeNull();
  });
  it("monta link sem barra duplicada e codificado", () => {
    expect(buildInvitationUrl("https://exemplo.test/", "a_b-c")).toBe("https://exemplo.test/educacao/convite?token=a_b-c");
  });
  it("interpreta resultado do banco de forma defensiva e com mensagens genéricas", () => {
    expect(parseRedeemResult({ status: "ok" })).toBe("ok");
    expect(parseRedeemResult({ status: "qualquer" })).toBe("invalid");
    expect(parseRedeemResult(null)).toBe("invalid");
    expect(redeemMessages.invalid).not.toMatch(/cadastrad|inscri/i);
  });
  it("convites de inscrições são individuais e de uso único", () => {
    const base = { label: "Piloto", origin: "workshop", registrationIds: ["00000000-0000-4000-8000-000000000001"] };
    expect(invitationCreateSchema.safeParse({ ...base, maxUses: 5 }).success).toBe(false);
    expect(invitationCreateSchema.safeParse(base).success).toBe(true);
    expect(invitationCreateSchema.safeParse({ ...base, grantScopeType: "experience" }).success).toBe(false);
  });
});

describe("cadastro mínimo e redirecionamentos", () => {
  it("cadastro pede apenas e-mail e senha", () => {
    expect(educationSignUpSchema.safeParse({ email: "A@Exemplo.test ", password: "12345678", passwordConfirmation: "12345678" })).toMatchObject({
      success: true,
      data: { email: "a@exemplo.test" }
    });
    expect(educationSignUpSchema.safeParse({ email: "a@exemplo.test", password: "1234567", passwordConfirmation: "1234567" }).success).toBe(false);
    expect(educationSignUpSchema.safeParse({ email: "a@exemplo.test", password: "12345678", passwordConfirmation: "x" }).success).toBe(false);
  });
  it("perfil exige aceite dos termos e rejeita campos extras nas preferências", () => {
    const base = { fullName: "Aluna Exemplo", profession: "Biomédica(o)", termsVersionIds: ["00000000-0000-4000-8000-000000000001"] };
    expect(educationOnboardingSchema.safeParse({ ...base, acceptTerms: false }).success).toBe(false);
    const ok = educationOnboardingSchema.safeParse({ ...base, acceptTerms: true, state: "", city: "" });
    expect(ok.success && ok.data.state === null && ok.data.city === null).toBe(true);
    expect(studyPreferencesSchema.safeParse({ role: "educationAdmin" }).success).toBe(false);
  });
  it("bloqueia redirecionamento aberto", () => {
    expect(safeEducationRedirect("/educacao/meus-estudos")).toBe("/educacao/meus-estudos");
    expect(safeEducationRedirect("//malicioso.test")).toBe("/educacao/inicio");
    expect(safeEducationRedirect("https://malicioso.test")).toBe("/educacao/inicio");
    expect(safeEducationRedirect("/painel")).toBe("/educacao/inicio");
    expect(safeEducationRedirect("/educacao\\..\\x")).toBe("/educacao/inicio");
  });
});
