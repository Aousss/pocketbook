import { Wallet } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface p-4">
      <div className="flex w-full max-w-100 flex-col gap-6 rounded-xl border bg-card p-8 shadow-m">
        <div className="flex items-center gap-3">
          <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Wallet className="size-5" strokeWidth={1.5} aria-hidden />
          </span>
          <span className="text-h3 font-bold">Pocketbook</span>
        </div>
        {children}
      </div>
    </main>
  );
}
