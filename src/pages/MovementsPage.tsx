import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { applyPageMeta } from '../lib/seo'
import {
  clearAnalytics,
  getAnalyticsSummary,
  trackPageView,
  type AnalyticsEvent,
  type AnalyticsSummary,
} from '../lib/tracking'

function labelFor(e: AnalyticsEvent): string {
  switch (e.type) {
    case 'page_view':
      return `Zobrazenie ${e.path}`
    case 'chat_start':
      return `Štart chatu (${e.source})`
    case 'recommendations_shown':
      return `Tipy zobrazené (${e.count})`
    case 'outbound_click':
      return `Odchod na Alza · ${e.productId}${
        e.source ? ` (${e.source})` : ''
      }`
    case 'share_click':
      return `Zdieľanie tipov · ${e.path}`
    case 'chat_outcome':
      if (e.kind === 'recommend') {
        return `Chat tipy (${e.tipCount}, ${e.mode})`
      }
      if (e.kind === 'error') {
        return `Chat chyba (${e.error || 'error'})`
      }
      return `Chat upresnenie (${e.mode})`
  }
}

function sourceLabel(src: string): string {
  switch (src) {
    case 'chat':
      return 'chat'
    case 'compare':
      return 'porovnanie'
    case 'landing':
      return 'landing'
    default:
      return src
  }
}

function formatWhen(iso: string): string {
  try {
    return new Intl.DateTimeFormat('sk-SK', {
      dateStyle: 'short',
      timeStyle: 'medium',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function MovementsPage() {
  const [summary, setSummary] = useState<AnalyticsSummary>(() => getAnalyticsSummary())

  useEffect(() => {
    applyPageMeta({
      title: 'Pohyby — VyberAI',
      description:
        'Lokálna analytika pohybov na VyberAI v tomto prehliadači. Bez indexácie.',
      path: '/pohyby',
      noindex: true,
    })
    trackPageView('/pohyby')
  }, [])

  useEffect(() => {
    const refresh = () => setSummary(getAnalyticsSummary())
    window.addEventListener('vyberai:analytics', refresh)
    window.addEventListener('vyberai:analytics-cleared', refresh)
    return () => {
      window.removeEventListener('vyberai:analytics', refresh)
      window.removeEventListener('vyberai:analytics-cleared', refresh)
    }
  }, [])

  function onClear() {
    clearAnalytics()
    setSummary(getAnalyticsSummary())
  }

  const paths = Object.entries(summary.byPath).sort((a, b) => b[1] - a[1])
  const products = Object.entries(summary.byProductClicks).sort(
    (a, b) => b[1] - a[1],
  )
  const sources = Object.entries(summary.byOutboundSource).sort(
    (a, b) => b[1] - a[1],
  )
  const ranks = Object.entries(summary.byOutboundRank).sort(
    (a, b) => Number(a[0]) - Number(b[0]),
  )
  const modes = Object.entries(summary.byChatMode).sort((a, b) => b[1] - a[1])

  return (
    <div className="page">
      <div className="atmosphere" aria-hidden="true">
        <div className="glow glow-a" />
        <div className="glow glow-b" />
        <div className="mesh" />
        <div className="grain" />
      </div>

      <header className="topbar">
        <Link className="brand-mark" to="/" aria-label="VyberAI domov">
          <span className="brand-mark-icon" aria-hidden="true" />
          VyberAI
        </Link>
        <p className="affiliate-note">Lokálne pohyby</p>
      </header>

      <main className="movements">
        <p className="landing-brand">VyberAI</p>
        <h1 className="landing-headline">Pohyby na stránke</h1>
        <p className="landing-lede">
          Jednoduchá analytika v tomto prehliadači — bez cookies tretích strán,
          bez textu chatu a bez osobných údajov. Len ty vidíš tieto čísla.
        </p>

        <ul className="movements-stats" aria-label="Súhrn">
          <li>
            <strong>{summary.pageViews}</strong>
            <span>zobrazenia</span>
          </li>
          <li>
            <strong>{summary.chatStarts}</strong>
            <span>štarty chatu</span>
          </li>
          <li>
            <strong>{summary.recommendationsShown}</strong>
            <span>zobrazené tipy</span>
          </li>
          <li>
            <strong>{summary.outboundClicks}</strong>
            <span>odchody na Alza</span>
          </li>
          <li>
            <strong>
              {summary.tipToClickRate == null
                ? '—'
                : `${summary.tipToClickRate} %`}
            </strong>
            <span>kliky / tip batch</span>
          </li>
          <li>
            <strong>{summary.chatRecommends}</strong>
            <span>odpovede s tipmi</span>
          </li>
          <li>
            <strong>{summary.chatClarifies}</strong>
            <span>upresnenia</span>
          </li>
          <li>
            <strong>{summary.chatErrors}</strong>
            <span>chat chyby</span>
          </li>
          <li>
            <strong>
              {summary.clarifyRate == null
                ? '—'
                : `${summary.clarifyRate} %`}
            </strong>
            <span>podiel upresnení</span>
          </li>
          <li>
            <strong>{summary.shareClicks}</strong>
            <span>zdieľania</span>
          </li>
        </ul>

        {paths.length > 0 && (
          <section className="movements-section" aria-label="Cesty">
            <h2>Podľa cesty</h2>
            <ul className="movements-paths">
              {paths.map(([path, count]) => (
                <li key={path}>
                  <code>{path}</code>
                  <span>{count}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {products.length > 0 && (
          <section className="movements-section" aria-label="Produkty">
            <h2>Kliky podľa produktu</h2>
            <ul className="movements-paths">
              {products.slice(0, 12).map(([id, count]) => (
                <li key={id}>
                  <code>{id}</code>
                  <span>{count}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {sources.length > 0 && (
          <section className="movements-section" aria-label="Zdroje odchodov">
            <h2>Odchody podľa zdroja</h2>
            <ul className="movements-paths">
              {sources.map(([src, count]) => (
                <li key={src}>
                  <code>{sourceLabel(src)}</code>
                  <span>{count}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {ranks.length > 0 && (
          <section className="movements-section" aria-label="Poradie tipov">
            <h2>Odchody podľa poradia tipu</h2>
            <ul className="movements-paths">
              {ranks.map(([rank, count]) => (
                <li key={rank}>
                  <code>#{rank}</code>
                  <span>{count}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {modes.length > 0 && (
          <section className="movements-section" aria-label="Režim chatu">
            <h2>Odpovede podľa režimu</h2>
            <ul className="movements-paths">
              {modes.map(([mode, count]) => (
                <li key={mode}>
                  <code>{mode}</code>
                  <span>{count}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="movements-section" aria-label="Nedávne">
          <div className="movements-section-head">
            <h2>Nedávne udalosti</h2>
            <button type="button" className="cta-ghost movements-clear" onClick={onClear}>
              Vymazať
            </button>
          </div>
          {summary.recent.length === 0 ? (
            <p className="movements-empty">Zatiaľ žiadne pohyby. Prejdi domov alebo do kategórie.</p>
          ) : (
            <ol className="movements-list">
              {summary.recent.map((e, i) => (
                <li key={`${e.at}-${e.type}-${i}`}>
                  <span className="movements-when">{formatWhen(e.at)}</span>
                  <span className="movements-label">{labelFor(e)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <div className="cta-row">
          <Link className="cta-primary" to="/">
            Späť na domov
          </Link>
        </div>
      </main>
    </div>
  )
}
