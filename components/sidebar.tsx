"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Shapes,
  Upload,
  Settings,
  Wallet,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/categories", label: "Categories", icon: Shapes },
  { href: "/import", label: "Import", icon: Upload },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({ footer }: { footer: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 flex h-screen w-62 shrink-0 flex-col gap-6 border-r bg-background px-4 py-6">
      <div className="flex items-center gap-3 px-2">
        <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Wallet className="size-5" strokeWidth={1.5} aria-hidden />
        </span>
        <span className="text-h3 font-bold">Pocketbook</span>
      </div>

      <nav aria-label="Main" className="flex flex-col gap-1">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-11 items-center gap-3 rounded-md px-3 text-muted-foreground transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
                active && "bg-primary/10 font-bold text-primary hover:bg-primary/10 hover:text-primary",
              )}
            >
              <Icon className="size-5" strokeWidth={1.5} aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* shortcut: static text until imports exist (phase 3), then read the latest import */}
      <div className="mt-auto flex flex-col gap-2 rounded-lg bg-surface p-4">
        <p className="font-bold">No imports yet</p>
        <p className="text-small text-muted-foreground">
          Your data shows up here after your first import
        </p>
      </div>

      {footer}
    </aside>
  );
}
