type SkipLinksProps = {
  /** Hash target after "skip to content", e.g. "#chat" or "#spustit-chat" */
  extraHref?: string
  extraLabel?: string
}

export function SkipLinks({ extraHref, extraLabel }: SkipLinksProps) {
  return (
    <nav className="skip-links" aria-label="Preskočiť">
      <a className="skip-link" href="#obsah">
        Preskočiť na obsah
      </a>
      {extraHref && extraLabel ? (
        <a className="skip-link" href={extraHref}>
          {extraLabel}
        </a>
      ) : null}
    </nav>
  )
}
