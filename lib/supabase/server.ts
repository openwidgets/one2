import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";

export async function createClient(): Promise<SupabaseClient> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.");

  // Native clients authenticate with a Supabase access token in Authorization.
  const requestHeaders = await headers();
  const authorization = requestHeaders.get("authorization") || "";
  const bearer = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (bearer) {
    const mobileClient = createSupabaseClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${bearer}` } },
    });
    const { data, error } = await mobileClient.auth.getUser(bearer);
    if (error || !data.user) throw new Error("Invalid or expired bearer token.");

    // Existing route handlers call auth.getUser() without a token. Bind that
    // call to the verified JWT; PostgREST queries still run under that user.
    const authProxy = new Proxy(mobileClient.auth, {
      get(target, property) {
        if (property === "getUser") return async (jwt?: string) => target.getUser(jwt || bearer);
        const value = Reflect.get(target, property, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
    return new Proxy(mobileClient, {
      get(target, property) {
        if (property === "auth") return authProxy;
        const value = Reflect.get(target, property, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    }) as SupabaseClient;
  }

  // Browser clients continue using the secure SSR cookie session.
  const cookieStore = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll() { return cookieStore.getAll(); },
      setAll(cookiesToSet) {
        try { cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options)); }
        catch { /* Server Components cannot write cookies. Middleware refreshes sessions. */ }
      },
    },
  });
}