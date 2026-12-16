export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex min-h-14 flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-h1 font-bold">{title}</h1>
        <p className="text-muted-foreground">{subtitle}</p>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}
