export function CategoryChip({ name, colour }: { name: string | null; colour?: string | null }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-surface px-2.5 py-0.5 text-small">
      {colour && <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: colour }} aria-hidden />}
      <span className="truncate">{name ?? "Uncategorised"}</span>
    </span>
  );
}
