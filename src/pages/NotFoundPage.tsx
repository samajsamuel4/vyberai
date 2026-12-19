import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { CATEGORY_LANDINGS } from '../data/landings'
import { applyPageMeta } from '../lib/seo'

export function NotFoundPage() {
  useEffect(() => {
    applyPageMeta({
      title: 'Stránka neexistuje — VyberAI',
      description: 'Táto cesta na VyberAI neexistuje. Vráť sa na úvod alebo vyber kategóriu.',
      path: '/',
      noindex: true,
      omitCanonical: true,
    })
  }, [])

  return (
    <div className="page">
      <div className="atmosphere atmosphere-mock" aria-hidden="true">
        <div className="grain" />
      </div>

      <header className="topbar">
        <Link className="brand-mark" to="/" aria-label="VyberAI domov">
          <span className="brand-mark-icon" aria-hidden="true" />
          VyberAI
        </Link>
        <p className="affiliate-note">Affiliate partner Alza.sk</p>
      </header>

      <main className="not-found">
        <p className="not-found-kicker">404</p>
        <h1>Táto stránka neexistuje</h1>
        <p className="not-found-lede">
          Adresa nesedí so žiadnou kategóriou. Vráť sa na úvod alebo vyber
          kategóriu nižšie — notebooky, telefóny, slúchadlá…
        </p>
        <div className="cta-row">
          <Link className="cta-primary" to="/">
            Späť na úvod
          </Link>
        </div>

        <section className="categories" aria-label="Kategórie">
          <h2>Kategórie</h2>
          <ul className="category-grid">
            {CATEGORY_LANDINGS.map((l) => (
              <li key={l.slug}>
                <Link className="category-link" to={`/${l.slug}`}>
                  {l.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="footer">
        <p>
          VyberAI je affiliate partner Alza.sk. Za nákup cez naše odkazy môžeme
          dostať províziu — cena pre teba ostáva rovnaká.
        </p>
      </footer>
    </div>
  )
}
