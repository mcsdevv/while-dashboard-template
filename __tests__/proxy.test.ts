import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  session: null as { user: { email: string; name: string } } | null,
  configured: true,
}));

vi.mock("@/lib/env", () => ({
  isAuthConfigured: () => state.configured,
}));

// Emulate the Auth.js wrapper: call the proxy handler with req.auth populated.
vi.mock("@/lib/auth", () => ({
  auth: (handler: (req: unknown) => unknown) => async (req: NextRequest) =>
    handler({ nextUrl: req.nextUrl, auth: state.session }),
}));

import { config, proxy } from "../proxy";

const run = proxy as unknown as (req: NextRequest) => Promise<Response>;

function call(path: string): Promise<Response> {
  return run(new NextRequest(`https://example.com${path}`));
}

function expectAllowed(response: Response) {
  expect(response.status).toBe(200);
  expect(response.headers.get("x-middleware-next")).toBe("1");
}

function expectRedirectToSignIn(response: Response, originalPath: string) {
  expect(response.status).toBe(307);
  const location = new URL(response.headers.get("location") ?? "");
  expect(location.pathname).toBe("/api/auth/signin");
  expect(location.searchParams.get("callbackUrl")).toBe(`https://example.com${originalPath}`);
}

// Every API route in app/api that is not session-exempt. The webhook and
// cron receivers authenticate themselves; /api/webhooks/status is a read
// endpoint and is not exempt.
const PROTECTED_API_ROUTES = [
  "/api/activity/abc-123",
  "/api/events",
  "/api/events/abc-123",
  "/api/metrics",
  "/api/settings",
  "/api/settings/field-mapping",
  "/api/settings/reset",
  "/api/settings/test",
  "/api/setup/field-mapping",
  "/api/setup/google/calendars",
  "/api/setup/google/validate",
  "/api/setup/notion",
  "/api/setup/notion/database",
  "/api/setup/notion/property",
  "/api/setup/notion/property/Name",
  "/api/setup/notion/validate",
  "/api/setup/status",
  "/api/setup/sync",
  "/api/setup/sync/verify-notion",
  "/api/setup/test",
  "/api/status",
  "/api/sync/backfill/fields",
  "/api/sync/historical",
  "/api/sync/trigger",
  "/api/webhooks/status",
];

const EXEMPT_PATHS = [
  "/api/auth/session",
  "/api/auth/signin",
  "/api/auth/callback/google",
  "/api/cron/sync-notion",
  "/api/cron/renew-webhook",
  "/api/admin/webhook/setup",
  "/api/webhooks/notion",
  "/api/webhooks/google-calendar",
  "/_next/static/chunks/main.js",
  "/favicon.ico",
  "/icon-no-bg.svg",
];

const PROTECTED_PAGES = [
  "/",
  "/setup",
  "/setup/1",
  "/calendar",
  "/events",
  "/settings",
  "/webhooks",
  "/activity",
  "/connections",
  "/field-mapping",
];

beforeEach(() => {
  state.session = null;
  state.configured = true;
});

describe("proxy signed out", () => {
  it("returns 401 for every non-exempt API route", async () => {
    for (const path of PROTECTED_API_ROUTES) {
      const response = await call(path);
      expect(response.status, path).toBe(401);
      expect(await response.json(), path).toEqual({ error: "Unauthorized" });
    }
  });

  it("redirects pages to sign-in with a callbackUrl", async () => {
    for (const path of PROTECTED_PAGES) {
      expectRedirectToSignIn(await call(path), path);
    }
  });

  it("allows exempt routes and static assets", async () => {
    for (const path of EXEMPT_PATHS) {
      expectAllowed(await call(path));
    }
  });
});

describe("proxy signed in", () => {
  beforeEach(() => {
    state.session = { user: { email: "owner@example.com", name: "Owner" } };
  });

  it("allows every API route, including the setup wizard APIs", async () => {
    for (const path of PROTECTED_API_ROUTES) {
      expectAllowed(await call(path));
    }
  });

  it("allows pages, including the setup wizard", async () => {
    for (const path of PROTECTED_PAGES) {
      expectAllowed(await call(path));
    }
  });
});

describe("proxy when auth is not configured", () => {
  beforeEach(() => {
    state.configured = false;
    // Even a presented session must not be trusted: it could only have been
    // minted with the public placeholder secret.
    state.session = { user: { email: "owner@example.com", name: "Owner" } };
  });

  it("fails closed with 401 for API routes despite a session", async () => {
    for (const path of PROTECTED_API_ROUTES) {
      expect((await call(path)).status, path).toBe(401);
    }
  });

  it("fails closed with a sign-in redirect for pages despite a session", async () => {
    expectRedirectToSignIn(await call("/setup/1"), "/setup/1");
  });

  it("still allows the sign-in page itself so misconfiguration is visible", async () => {
    expectAllowed(await call("/api/auth/signin"));
  });
});

describe("proxy matcher", () => {
  it("excludes Next.js static assets from the proxy", () => {
    expect(config.matcher.join(" ")).toContain("_next/static");
    expect(config.matcher.join(" ")).toContain("_next/image");
  });
});
