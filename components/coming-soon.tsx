// shortcut: placeholder for pages not built yet, delete once every phase is done
export function ComingSoon({ phase }: { phase: number }) {
  return (
    <div className="rounded-xl border bg-card p-8 text-muted-foreground shadow-s">
      This page is built in phase {phase} of the plan.
    </div>
  );
}
