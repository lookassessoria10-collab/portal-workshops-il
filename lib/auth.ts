import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/supabase/types";
import { hasPermission, type Permission, type Role } from "@/lib/domain/permissions";

export async function getCurrentProfile() {
  const supabase = await createSupabaseServerClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id,fullName,email,role,isActive,lastLoginAt")
    .eq("id", userData.user.id)
    .single();

  return (data as Profile | null) ?? null;
}

export async function requireProfile(permission?: Permission) {
  const profile = await getCurrentProfile();
  if (!profile || !profile.isActive) redirect(`/login`);
  if (permission && !hasPermission(profile.role as Role, permission)) redirect("/painel/sem-permissao");
  return profile;
}
