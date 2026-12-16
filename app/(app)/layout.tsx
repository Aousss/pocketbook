import { Suspense } from "react";
import { Sidebar } from "@/components/sidebar";
import { UserMenu, UserMenuSkeleton } from "@/components/user-menu";
import { LastImport } from "@/components/last-import";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface md:flex-row">
      <Sidebar
        status={
          <Suspense fallback={<div className="h-12 animate-pulse rounded-md bg-background" aria-hidden />}>
            <LastImport />
          </Suspense>
        }
        footer={
          // The session is per-request, so it streams in after the static shell.
          <Suspense fallback={<UserMenuSkeleton />}>
            <UserMenu />
          </Suspense>
        }
      />
      <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 pb-24 md:p-8">{children}</main>
    </div>
  );
}
