import type { SupabaseClient } from "@supabase/supabase-js";

export async function accountIdByEmail(admin: SupabaseClient, email: string): Promise<string | null> {
  const { data, error } = await admin.rpc("account_id_by_email", { candidate: email });
  if (error) throw new Error("account lookup failed");
  return typeof data === "string" ? data : null;
}
