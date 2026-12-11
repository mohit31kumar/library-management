import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, validateAdminToken } from "@/server/auth/admin-session";
import { AdminDashboard } from "@/features/analytics/admin-dashboard";

export const metadata: Metadata = { title: "Admin Dashboard" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!validateAdminToken(token)) redirect("/admin/login");
  return <AdminDashboard />;
}
