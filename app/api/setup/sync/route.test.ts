import { NextRequest } from "next/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { fetchGcalEventsSince, setupGcalWebhook } from "@/lib/google-calendar/client";
import { getGoogleConfig, getNotionConfig } from "@/lib/settings";
import {
  getNotionWebhook,
  getWebhookChannel,
  saveNotionWebhook,
} from "@/lib/webhook/channel-manager";
import { POST } from "./route";

vi.mock("@/lib/google-calendar/client", () => ({
  fetchGcalEventsSince: vi.fn(),
  setupGcalWebhook: vi.fn(),
  stopGcalWebhook: vi.fn(),
}));
vi.mock("@/lib/settings", () => ({
  getGoogleConfig: vi.fn(),
  getNotionConfig: vi.fn(),
}));
vi.mock("@/lib/webhook/channel-manager", () => ({
  deleteWebhookChannel: vi.fn(),
  getNotionWebhook: vi.fn(),
  getWebhookChannel: vi.fn(),
  isChannelExpired: vi.fn(),
  saveNotionWebhook: vi.fn(),
  saveWebhookChannel: vi.fn(),
  updateSyncState: vi.fn(),
}));
vi.mock("@/lib/webhook/status", () => ({ getSyncStatus: vi.fn() }));

function setupRequest() {
  return new NextRequest("https://example.com/api/setup/sync", {
    method: "POST",
    headers: { "x-forwarded-host": "example.com", host: "example.com" },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getGoogleConfig).mockResolvedValue({ calendarId: "calendar-1" } as never);
  vi.mocked(getNotionConfig).mockResolvedValue({ databaseId: "database-1" } as never);
  vi.mocked(getWebhookChannel).mockResolvedValue(null);
  vi.mocked(setupGcalWebhook).mockResolvedValue({
    channelId: "channel-1",
    resourceId: "resource-1",
    expiration: Date.now() + 86400000,
  } as never);
  vi.mocked(fetchGcalEventsSince).mockResolvedValue({
    events: [],
    nextSyncToken: "sync-token",
  } as never);
});

describe("POST /api/setup/sync Notion pending record", () => {
  test("saves a pending record when none exists", async () => {
    vi.mocked(getNotionWebhook).mockResolvedValue(null);

    expect((await POST(setupRequest())).status).toBe(200);
    expect(saveNotionWebhook).toHaveBeenCalledWith(
      expect.objectContaining({ verificationToken: "pending", verified: false }),
    );
  });

  test("refreshes a stale pending record so verification can be retried", async () => {
    vi.mocked(getNotionWebhook).mockResolvedValue({
      subscriptionId: "pending",
      databaseId: "database-1",
      verificationToken: "pending",
      verified: false,
      createdAt: new Date(Date.now() - 8 * 86400000),
    });

    expect((await POST(setupRequest())).status).toBe(200);

    expect(saveNotionWebhook).toHaveBeenCalledTimes(1);
    const saved = vi.mocked(saveNotionWebhook).mock.calls[0][0];
    expect(saved.verificationToken).toBe("pending");
    expect(saved.verified).toBe(false);
    expect(new Date(saved.createdAt).getTime()).toBeGreaterThan(Date.now() - 60000);
  });

  test("never resets a stored real token back to pending", async () => {
    vi.mocked(getNotionWebhook).mockResolvedValue({
      subscriptionId: "subscription-1",
      databaseId: "database-1",
      verificationToken: "real-token-from-notion",
      verified: false,
      createdAt: new Date(),
    });

    expect((await POST(setupRequest())).status).toBe(200);
    expect(saveNotionWebhook).not.toHaveBeenCalled();
  });
});
