import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { env } from "./env";

let cachedClient: SupabaseClient | null = null;

/**
 * Returns a Supabase client authenticated with the service role key.
 *
 * SECURITY: this client bypasses Row Level Security. It must only be used in
 * server-side code (route handlers, server components, tests) and never be
 * imported into a client component.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (!cachedClient) {
    cachedClient = createClient(env.getSupabaseUrl(), env.getSupabaseServiceRoleKey(), {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return cachedClient;
}
