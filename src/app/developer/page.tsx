import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { developerPanelEnabled, DEVELOPER_COOKIE, verifyDeveloperToken } from "@/server/developer/auth";
import { developerTerminalMode } from "@/server/developer/policy";
import { DeveloperConsole } from "@/features/developer/developer-console";

export const metadata: Metadata = { title: "Developer Workspace" };
export const dynamic = "force-dynamic";

export default async function DeveloperPage() {
  if (!developerPanelEnabled()) notFound();
  const session = (await cookies()).get(DEVELOPER_COOKIE)?.value;
  if (!verifyDeveloperToken(session)) redirect("/developer/login");
  return <DeveloperConsole terminalConfigured={developerTerminalMode() !== null} />;
}
