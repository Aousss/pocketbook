import { Suspense } from "react";
import { Wallet } from "lucide-react";
import { NavLinks, NavList } from "@/components/nav-links";

export function Sidebar({
  status,
  footer,
}: {
  status: React.ReactNode;
  footer: React.ReactNode;
}) {
  const brand = (
    <div className="flex items-center gap-3 px-2">
      <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <Wallet className="size-5" strokeWidth={1.5} aria-hidden />
      </span>
      <span className="text-h3 font-bold">Pocketbook</span>
    </div>
  );

  return (
    <>
      {/* Phones: a top bar with the account, and the menu as a tab bar along the bottom. */}
      <header className="flex h-16 items-center gap-2 border-b bg-background px-2 md:hidden">
        {brand}
        <div className="min-w-0 flex-1">{footer}</div>
      </header>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background md:hidden">
        <Suspense fallback={<NavList pathname={null} bar />}>
          <NavLinks bar />
        </Suspense>
      </div>

      <aside className="sticky top-0 hidden h-screen w-62 shrink-0 flex-col gap-6 border-r md:flex bg-background px-4 py-6">
        {brand}

        {/* The current URL is per-request; until it is known, show the menu without a highlight. */}
        <Suspense fallback={<NavList pathname={null} />}>
          <NavLinks />
        </Suspense>

        <div className="mt-auto flex min-h-22 flex-col gap-2 rounded-lg bg-surface p-4">{status}</div>

        {footer}
      </aside>
    </>
  );
}
