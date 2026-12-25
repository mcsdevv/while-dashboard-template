import { AppShell } from "@/components/shell";
import { auth } from "@/lib/auth";
import { isAuthConfigured } from "@/lib/env";
import { isSetupComplete } from "@/lib/settings";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  // Enforce the session here as well as in the proxy: the proxy matcher
  // skips paths containing a dot, so a signed-out request to a dynamic
  // page route with a dotted segment (e.g. /events/<id>.png) would
  // otherwise render the dashboard shell.
  const session = isAuthConfigured() ? await auth() : null;
  if (!session) {
    redirect("/api/auth/signin");
  }

  const setupComplete = await isSetupComplete();
  if (!setupComplete) {
    redirect("/setup");
  }

  return <AppShell>{children}</AppShell>;
}
