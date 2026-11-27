export default function PageHeader({ code, title, description, actions }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
      <div className="min-w-0">
        {code && <p className="eyebrow">{code}</p>}
        <h1 className="mt-2 font-display text-3xl leading-none tracking-tight text-ink sm:text-4xl">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-graphite">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-end gap-2">{actions}</div>}
    </header>
  )
}
