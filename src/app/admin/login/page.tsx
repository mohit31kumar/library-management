import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, validateAdminToken } from "@/server/auth/admin-session";
import { AdminLoginForm } from "@/features/analytics/admin-login-form";

export const metadata: Metadata = { title: "Admin Login" };
export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (validateAdminToken(token)) redirect("/admin");
  return <AdminLoginForm />;
}
