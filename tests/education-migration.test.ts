// Verificações estáticas das migrações educacionais. Os testes de comportamento (RLS real)
// estão em supabase/tests/education_rls.test.sql e rodam com scripts/test-education-db.sh.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dir = join(process.cwd(), "supabase", "migrations");
const files = readdirSync(dir).filter((name) => name.endsWith(".sql")).sort();
const education = readFileSync(join(dir, "007_education_foundation.sql"), "utf8");
const withoutComments = education.replace(/--.*$/gm, "");

const educationTables = [...withoutComments.matchAll(/create table if not exists public\."(education\w+)"/g)].map((match) => match[1]);

describe("migrações", () => {
  it("são numeradas em sequência sem lacunas", () => {
    files.forEach((name, index) => expect(name.startsWith(String(index + 1).padStart(3, "0") + "_")).toBe(true));
  });

  it("007 é aditiva: não remove nem renomeia objetos existentes", () => {
    expect(withoutComments).not.toMatch(/\bdrop\s+(table|column|schema|function|view|type)\b/i);
    expect(withoutComments).not.toMatch(/\brename\b/i);
    expect(withoutComments).not.toMatch(/\btruncate\b/i);
    expect(withoutComments).not.toMatch(/\bdelete\s+from\b/i);
    // Só altera tabelas educacionais (e nenhuma das 16 tabelas originais).
    const altered = [...withoutComments.matchAll(/alter table public\.("?)(\w+)\1/gi)].map((match) => match[2]);
    for (const table of altered) expect(table.startsWith("education") || table === "%I").toBe(true);
    expect(withoutComments).not.toMatch(/(insert into|update)\s+public\.profiles/i);
  });

  it("todas as tabelas educacionais têm RLS e revogação de grants padrão", () => {
    expect(educationTables.length).toBeGreaterThanOrEqual(15);
    const rlsList = withoutComments.match(/foreach t in array array\[([\s\S]*?)\]/)?.[1] ?? "";
    for (const table of educationTables) expect(rlsList).toContain(`'${table}'`);
  });

  it("gabaritos nunca são concedidos a visitantes e tentativas não têm grant", () => {
    expect(withoutComments).not.toMatch(/grant [^;]* on public\."educationBlockSecrets" to [^;]*anon/);
    expect(withoutComments).not.toMatch(/grant [^;]* on public\."educationInvitationAttempts"/);
    expect(withoutComments).not.toMatch(/grant (insert|update|all)[^;]* on public\."educationProgress"/);
    expect(withoutComments).not.toMatch(/grant (insert|update|all)[^;]* on public\."educationResponses"/);
  });

  it("aluno não recebe grant de escrita na coluna status do perfil", () => {
    const grants = withoutComments.match(/grant (insert|update) \(([^)]*)\) on public\."educationProfiles"/g) ?? [];
    expect(grants.length).toBe(2);
    for (const grant of grants) {
      expect(grant).not.toMatch(/\bstatus\b/);
      expect(grant).not.toMatch(/deletionRequestedAt/);
    }
  });

  it("funções security definer fixam search_path", () => {
    const blocks = withoutComments.split(/create or replace function/i).slice(1);
    for (const block of blocks) {
      const header = block.slice(0, block.indexOf("as $$"));
      if (/security definer/i.test(header)) expect(header).toMatch(/set search_path = public/);
    }
  });

  it("buckets educacionais não reutilizam o bucket público de capas", () => {
    expect(withoutComments).not.toMatch(/workshop-covers/);
    expect(withoutComments).toMatch(/'education-protected', 'education-protected', false/);
    expect(withoutComments).toMatch(/'education-materials', 'education-materials', false/);
    expect(withoutComments).not.toMatch(/image\/svg/);
  });

  it("termos iniciais estão marcados como pendentes de aprovação jurídica", () => {
    expect(withoutComments).toMatch(/RASCUNHO PENDENTE DE APROVAÇÃO JURÍDICA/);
    expect(withoutComments).not.toMatch(/'approved'\)\s*on conflict \(kind, version\)/);
  });
});

describe("migração 008", () => {
  const sql = readFileSync(join(dir, "008_education_editor.sql"), "utf8").replace(/--.*$/gm, "");
  it("é aditiva e o salvamento roda com os privilégios de quem chama (RLS vale)", () => {
    expect(sql).not.toMatch(/\b(drop|alter|truncate|rename)\b/i);
    expect(sql).toMatch(/function public\.education_save_draft[\s\S]*?security invoker/);
    expect(sql).not.toMatch(/grant execute on function public\.education_save_draft[^;]*anon/);
  });
});
