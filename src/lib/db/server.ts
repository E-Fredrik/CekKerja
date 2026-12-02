import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { SESSION_ONLY_COOKIE, withLifetime } from "../auth/remember.ts";
import { supabaseConfig } from "./config.ts";

export async function routeSupabase(choice?: { sessionOnly: boolean }): Promise<SupabaseClient | null> {
  const config = supabaseConfig();
  if (!config) return null;
  const store = await cookies();
  const sessionOnly = choice?.sessionOnly ?? store.get(SESSION_ONLY_COOKIE)?.value === "1";
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => store.set(name, value, withLifetime(options, sessionOnly)));
      },
    },
  });
}
