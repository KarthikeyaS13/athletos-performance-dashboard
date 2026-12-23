export const PageHeader = ({ title, children, action }) => (
  <div className="flex flex-wrap items-center justify-between gap-3">
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h1>
      <p className="mt-1 text-sm text-muted">{children}</p>
    </div>
    {action}
  </div>
);
