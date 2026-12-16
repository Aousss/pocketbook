"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, LayoutDashboard, Settings, Shapes, Upload } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/categories", label: "Categories", icon: Shapes },
  { href: "/import", label: "Import", icon: Upload },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function NavLinks({ bar = false }: { bar?: boolean }) {
  return <NavList pathname={usePathname()} bar={bar} />;
}

/** `bar`: the phone tab bar, icons over short labels. */
export function NavList({ pathname, bar = false }: { pathname: string | null; bar?: boolean }) {
  return (
    <nav aria-label="Main" className={bar ? "grid grid-cols-5" : "flex flex-col gap-1"}>
      {navItems.map(({ href, label, icon: Icon }) => {
        const active =
          pathname !== null && (href === "/" ? pathname === "/" : pathname.startsWith(href));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              bar
                ? "flex h-16 min-w-0 flex-col items-center justify-center gap-1 text-[0.6875rem] text-muted-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                : "flex h-11 items-center gap-3 rounded-md px-3 text-muted-foreground transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
              active && (bar ? "font-bold text-primary" : "bg-primary/10 font-bold text-primary hover:bg-primary/10 hover:text-primary"),
            )}
          >
            <Icon className="size-5" strokeWidth={1.5} aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
