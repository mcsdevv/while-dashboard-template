import { auth } from "@/lib/auth";
import { isAuthConfigured } from "@/lib/env";
import type { NextAuthRequest } from "next-auth";
import { NextResponse } from "next/server";

// Routes that authenticate themselves (auth handlers, bearer-secret cron and
// admin endpoints, signature-checked webhook receivers) or serve assets.
// The webhook receivers are exempt individually: /api/webhooks/status is a
// read/debug endpoint and requires a session like every other API route.
const SESSION_EXEMPT_PREFIXES = ["/api/auth/", "/api/cron/", "/api/admin/"];
const SESSION_EXEMPT_PATHS = new Set(["/api/webhooks/notion", "/api/webhooks/google-calendar"]);

function isStaticAsset(pathname: string): boolean {
  if (pathname.startsWith("/_next/") || pathname === "/favicon.ico") return true;
  // Files in public/ (icons, images) are served by name; page and API paths
  // in this app never contain a file extension.
  const lastSegment = pathname.split("/").pop() ?? "";
  return !pathname.startsWith("/api/") && lastSegment.includes(".");
}

function isSessionExempt(pathname: string): boolean {
  return (
    SESSION_EXEMPT_PATHS.has(pathname) ||
    SESSION_EXEMPT_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
    isStaticAsset(pathname)
  );
}

function denyUnauthenticated(request: NextAuthRequest): NextResponse {
  const { nextUrl } = request;
  if (nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const signInUrl = nextUrl.clone();
  signInUrl.pathname = "/api/auth/signin";
  signInUrl.search = "";
  signInUrl.searchParams.set("callbackUrl", nextUrl.href);
  return NextResponse.redirect(signInUrl);
}

export const proxy = auth((request) => {
  const { pathname } = request.nextUrl;

  if (isSessionExempt(pathname)) {
    return NextResponse.next();
  }

  // Fail closed: without configured auth no session can be trusted (the
  // placeholder secret used at build time is public in the source).
  if (!isAuthConfigured() || !request.auth?.user) {
    return denyUnauthenticated(request);
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)", "/api/:path*"],
};
