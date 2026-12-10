import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const publicPaths = ["/login", "/signup", "/forgot-password", "/reset-password", "/auth/callback", "/api/health"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  let response = NextResponse.next({ request });

  // API handlers perform their own Supabase user and organization checks.
  // Reject cross-origin cookie-authenticated mutations; native Bearer clients
  // are not subject to browser Origin semantics.
  if (pathname.startsWith("/api/")) {
    const mutating = ["POST", "PUT", "PATCH", "DELETE"].includes(request.method);
    const authorization = request.headers.get("authorization") || "";
    const origin = request.headers.get("origin");
    if (mutating && !/^Bearer\s+/i.test(authorization) && origin) {
      try {
        if (new URL(origin).origin !== request.nextUrl.origin) return NextResponse.json({ error: "Cross-origin API mutation rejected." }, { status: 403 });
      } catch { return NextResponse.json({ error: "Invalid request origin." }, { status: 403 }); }
    }
    return response;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const isPublic = pathname.startsWith("/s/") || publicPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  if (!url || !key) {
    if (process.env.NODE_ENV === "production" && !isPublic) return NextResponse.json({ error: "Authentication service is not configured." }, { status: 503 });
    return response;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user && !isPublic) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }
  if (user && ["/login", "/signup"].includes(pathname)) return NextResponse.redirect(new URL("/", request.url));
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};