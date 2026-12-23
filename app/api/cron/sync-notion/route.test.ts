import { reconcileNotionEvents } from "@/lib/sync/reconcile";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { GET } from "./route";

vi.mock("@/lib/sync/reconcile", () => ({
  reconcileNotionEvents: vi.fn(),
}));

function request(authorization?: string) {
  return new NextRequest("https://example.com/api/cron/sync-notion", {
    headers: authorization ? { authorization } : {},
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(reconcileNotionEvents).mockResolvedValue({ status: "ok" } as never);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("daily Notion reconciliation cron", () => {
  test("runs with the configured CRON_SECRET", async () => {
    vi.stubEnv("CRON_SECRET", "test-cron-secret");
    expect((await GET(request("Bearer test-cron-secret"))).status).toBe(200);
    expect(reconcileNotionEvents).toHaveBeenCalledExactlyOnceWith();
  });

  test("rejects a missing or wrong bearer token", async () => {
    vi.stubEnv("CRON_SECRET", "test-cron-secret");
    expect((await GET(request())).status).toBe(401);
    expect((await GET(request("Bearer wrong-secret"))).status).toBe(401);
    expect(reconcileNotionEvents).not.toHaveBeenCalled();
  });

  test("rejects every request when CRON_SECRET is unset", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await GET(request("Bearer anything"))).status).toBe(401);
    expect((await GET(request())).status).toBe(401);
    expect(reconcileNotionEvents).not.toHaveBeenCalled();
  });
});
