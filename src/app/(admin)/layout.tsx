import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { PortalNav } from "@/components/PortalNav";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PortalNav user={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-8">
        {children}
      </main>
    </div>
  );
}
