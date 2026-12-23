import { getNotionWebhook, getWebhookChannel } from "@/lib/webhook/channel-manager";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { getNotionWebhookStatus } from "./status";

vi.mock("@/lib/webhook/channel-manager", () => ({
  getNotionWebhook: vi.fn(),
  getWebhookChannel: vi.fn(),
  isChannelExpired: vi.fn(),
}));

vi.mock("@/lib/settings", () => ({
  getGoogleConfig: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getWebhookChannel).mockResolvedValue(null);
});

describe("getNotionWebhookStatus", () => {
  // This is the signed-in owner's one way to read the first accepted token
  // (via GET /api/setup/sync) so it can be pasted into the Notion UI.
  test("surfaces the stored token while verification is pending", async () => {
    vi.mocked(getNotionWebhook).mockResolvedValue({
      subscriptionId: "pending",
      databaseId: "database",
      verificationToken: "real-token-from-notion",
      verified: false,
      createdAt: new Date(),
    });

    const status = await getNotionWebhookStatus();

    expect(status.verificationToken).toBe("real-token-from-notion");
    expect(status.state).toBe("verification_required");
  });

  test("does not surface the placeholder token before Notion sends one", async () => {
    vi.mocked(getNotionWebhook).mockResolvedValue({
      subscriptionId: "pending",
      databaseId: "database",
      verificationToken: "pending",
      verified: false,
      createdAt: new Date(),
    });

    const status = await getNotionWebhookStatus();

    expect(status.verificationToken).toBeUndefined();
  });

  test("does not surface the token once verified", async () => {
    vi.mocked(getNotionWebhook).mockResolvedValue({
      subscriptionId: "subscription",
      databaseId: "database",
      verificationToken: "real-token-from-notion",
      verified: true,
      createdAt: new Date(),
    });

    const status = await getNotionWebhookStatus();

    expect(status.verificationToken).toBeUndefined();
    expect(status.active).toBe(true);
  });
});
