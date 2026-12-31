/** Pearl page header: icon badge, title, one-line purpose, and the page's own buttons on the right. */
export default function PageHeader({ icon: Icon, title, description, actions }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        {Icon && <span className="app-icon-badge size-10 shrink-0"><Icon size={16} aria-hidden="true" /></span>}
        <div className="min-w-0">
          <h1 className="app-section-title">{title}</h1>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
