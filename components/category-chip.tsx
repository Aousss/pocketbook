export function CategoryChip({ name }: { name: string | null }) {
  return (
    <span className="inline-flex max-w-full items-center truncate rounded-full bg-surface px-2.5 py-0.5 text-small">
      {name ?? "Uncategorised"}
    </span>
  );
}
