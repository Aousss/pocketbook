import { requireUser } from "@/lib/session";
import { SignOutButton } from "@/components/sign-out-button";

export async function UserMenu() {
  const user = await requireUser();
  return (
    <div className="flex items-center justify-between gap-2 px-2">
      <div className="min-w-0">
        <p className="truncate font-bold">{user.name}</p>
        <p className="truncate text-small text-muted-foreground">{user.email}</p>
      </div>
      <SignOutButton />
    </div>
  );
}

export function UserMenuSkeleton() {
  return <div className="h-10 animate-pulse rounded-md bg-surface" aria-hidden />;
}
