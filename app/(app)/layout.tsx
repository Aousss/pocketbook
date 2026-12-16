import { Suspense } from "react";
import { Sidebar } from "@/components/sidebar";
import { UserMenu, UserMenuSkeleton } from "@/components/user-menu";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-surface">
      <Sidebar
        footer={
          // The session is per-request, so it streams in after the static shell.
          <Suspense fallback={<UserMenuSkeleton />}>
            <UserMenu />
          </Suspense>
        }
      />
      <main className="flex min-w-0 flex-1 flex-col gap-6 p-8">{children}</main>
    </div>
  );
}
