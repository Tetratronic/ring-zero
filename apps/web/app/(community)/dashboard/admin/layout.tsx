import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { requireAuthenticated } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireAuthenticated();

  if (user.role !== "ADMIN" && user.role !== "MODERATOR") {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen w-full bg-gray-950 text-white">
      <header className="border-b border-gray-800 px-4 py-4">
        <div className="mx-auto max-w-4xl">
          <h1 className="text-xl font-bold">User management</h1>
          <p className="mt-1 text-sm text-gray-400">Signed in as {user.role}</p>
          <div className="mt-3 flex flex-col gap-1 text-sm text-gray-400">
            <p>Guest: cannot access the dashboard.</p>
            <p>User: has no admin access.</p>
            <p>Moderator: can view users.</p>
            <p>Admin: can manage users and roles.</p>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl">{children}</main>
    </div>
  );
}
