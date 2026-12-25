import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  isAuthConfigured: vi.fn(),
  isSetupComplete: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/env", () => ({ isAuthConfigured: mocks.isAuthConfigured }));
vi.mock("@/lib/settings", () => ({ isSetupComplete: mocks.isSetupComplete }));
vi.mock("@/components/shell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

import AuthenticatedLayout from "./layout";

const session = { user: { email: "owner@example.com", name: "Owner" } };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.redirect.mockImplementation((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  });
});

describe("AuthenticatedLayout", () => {
  it("redirects to sign-in without a session even when setup is complete", async () => {
    // The proxy matcher skips paths containing a dot (e.g. /events/<id>.png),
    // so the layout must enforce the session server-side as well.
    mocks.isAuthConfigured.mockReturnValue(true);
    mocks.auth.mockResolvedValue(null);
    mocks.isSetupComplete.mockResolvedValue(true);

    await expect(AuthenticatedLayout({ children: "child" })).rejects.toThrow(
      "NEXT_REDIRECT:/api/auth/signin",
    );
    expect(mocks.redirect).toHaveBeenCalledWith("/api/auth/signin");
  });

  it("fails closed to sign-in when auth is not configured", async () => {
    mocks.isAuthConfigured.mockReturnValue(false);
    mocks.auth.mockResolvedValue(session);
    mocks.isSetupComplete.mockResolvedValue(true);

    await expect(AuthenticatedLayout({ children: "child" })).rejects.toThrow(
      "NEXT_REDIRECT:/api/auth/signin",
    );
  });

  it("redirects to setup when signed in but setup is incomplete", async () => {
    mocks.isAuthConfigured.mockReturnValue(true);
    mocks.auth.mockResolvedValue(session);
    mocks.isSetupComplete.mockResolvedValue(false);

    await expect(AuthenticatedLayout({ children: "child" })).rejects.toThrow(
      "NEXT_REDIRECT:/setup",
    );
  });

  it("renders children when signed in and setup is complete", async () => {
    mocks.isAuthConfigured.mockReturnValue(true);
    mocks.auth.mockResolvedValue(session);
    mocks.isSetupComplete.mockResolvedValue(true);

    const result = await AuthenticatedLayout({ children: "child" });
    expect(result.props.children).toBe("child");
  });
});
