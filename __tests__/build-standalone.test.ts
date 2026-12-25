import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const outputDir = join(repoRoot, "dist-standalone");

beforeAll(() => {
  execFileSync(
    join(repoRoot, "node_modules/.bin/tsx"),
    [join(repoRoot, "scripts/build-standalone.ts")],
    {
      cwd: repoRoot,
      stdio: "pipe",
      timeout: 120_000,
    },
  );
}, 120_000);

afterAll(() => {
  rmSync(outputDir, { recursive: true, force: true });
});

describe("build-standalone template output", () => {
  it("contains vercel.json with both crons", () => {
    const vercelPath = join(outputDir, "vercel.json");
    expect(existsSync(vercelPath)).toBe(true);

    const crons = JSON.parse(readFileSync(vercelPath, "utf-8")).crons as {
      path: string;
      schedule: string;
    }[];
    expect(crons.map((cron) => cron.path).sort()).toEqual([
      "/api/cron/renew-webhook",
      "/api/cron/sync-notion",
    ]);
    for (const cron of crons) {
      expect(cron.schedule).toBeTruthy();
    }
  });

  it("contains proxy.ts whenever the dashboard has one", () => {
    if (!existsSync(join(repoRoot, "apps/dashboard/proxy.ts"))) {
      return;
    }
    expect(existsSync(join(outputDir, "proxy.ts"))).toBe(true);
  });

  it("does not copy local env files into the template", () => {
    // A developer's apps/dashboard/.env.local holds real secrets; the
    // standalone build must never publish it to the public template.
    expect(existsSync(join(outputDir, ".env.local"))).toBe(false);
    expect(existsSync(join(outputDir, ".env"))).toBe(false);
    expect(existsSync(join(outputDir, ".env.example"))).toBe(true);
  });

  it("generated README deploy button asks for CRON_SECRET and SETTINGS_ENCRYPTION_KEY", () => {
    const readme = readFileSync(join(outputDir, "README.md"), "utf-8");
    expect(readme).toContain("CRON_SECRET,SETTINGS_ENCRYPTION_KEY");
  });
});
