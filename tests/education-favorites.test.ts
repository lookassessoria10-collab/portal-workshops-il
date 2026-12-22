import { beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ insert: vi.fn(), filters: [] as Array<[string, string]>, revalidate: vi.fn(), error: null as { code: string } | null }));
vi.mock("next/cache", () => ({ revalidatePath: calls.revalidate }));
vi.mock("@/lib/education/auth", () => ({ requireEducationStudent: async () => ({ userId: "aluno-a" }) }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    from: () => ({
      insert: async (row: unknown) => { calls.insert(row); return { error: calls.error }; },
      delete: () => {
        const query = { eq: (column: string, value: string) => { calls.filters.push([column, value]); return query; }, then: (done: (value: unknown) => void) => done({ error: calls.error }) };
        return query;
      }
    })
  })
}));

import { setFavoriteAction } from "@/app/actions/education-favorites";

const ID = "11111111-1111-4111-8111-111111111111";

describe("favoritos do aluno", () => {
  beforeEach(() => { calls.insert.mockReset(); calls.revalidate.mockReset(); calls.filters.length = 0; calls.error = null; });

  it("grava sempre com a identidade da sessão", async () => {
    expect(await setFavoriteAction(ID, true)).toEqual({ ok: true });
    expect(calls.insert).toHaveBeenCalledWith({ userId: "aluno-a", experienceId: ID });
  });

  it("remove somente o favorito do próprio aluno", async () => {
    expect(await setFavoriteAction(ID, false)).toEqual({ ok: true });
    expect(calls.filters).toEqual([["userId", "aluno-a"], ["experienceId", ID]]);
  });

  it("favoritar duas vezes não é erro; recusa do banco é", async () => {
    calls.error = { code: "23505" };
    expect(await setFavoriteAction(ID, true)).toEqual({ ok: true });
    calls.error = { code: "42501" };
    expect(await setFavoriteAction(ID, true)).toEqual({ ok: false });
  });

  it("recusa identificador inválido sem tocar no banco", async () => {
    expect(await setFavoriteAction("1 or 1=1", true)).toEqual({ ok: false });
    expect(calls.insert).not.toHaveBeenCalled();
  });
});
