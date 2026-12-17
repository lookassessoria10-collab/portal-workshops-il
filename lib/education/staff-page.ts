import { requireEducationStaff } from "@/lib/education/auth";
import type { EducationPermission } from "@/lib/education/permissions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Sessão da equipe educacional + indicação (somente visual) de que também é usuário interno. */
export async function loadStaffPage(permission: EducationPermission) {
  const context = await requireEducationStaff(permission);
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("is_internal");
  return { context, isInternal: data === true };
}
