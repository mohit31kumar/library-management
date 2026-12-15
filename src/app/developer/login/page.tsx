import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { developerPanelEnabled, DEVELOPER_COOKIE, verifyDeveloperToken } from "@/server/developer/auth";
import { DeveloperLogin } from "@/features/developer/developer-login";

export const metadata: Metadata = { title: "Developer Sign In" };
export const dynamic = "force-dynamic";

export default async function DeveloperLoginPage() {
  if (!developerPanelEnabled()) notFound();
  if (verifyDeveloperToken((await cookies()).get(DEVELOPER_COOKIE)?.value)) redirect("/developer");
  return <DeveloperLogin />;
}
