# VyberAI

Slovenská MVP stránka s AI chatom, ktorý odporúča elektroniku a posiela návštevníka na Alza.sk cez affiliate odkaz.

## Funkcie

- Landing + chat (nie dashboard)
- `POST /api/chat` — LLM keď je `OPENAI_API_KEY` + Cursor identity; inak rule-based katalóg
- SEO kategórie, porovnanie tipov, lokálne pohyby (`/pohyby`)
- Affiliate odkazy (`AFFILIATE_ID`) cez chat aj `GET /api/out?id=…` (landing ukážky)
- Lokálne pohyby `/pohyby` vrátane tip→klik funnelu
- Slovenčina, mobile + desktop

## Spustenie

```bash
npm install
npm run dev
```

Dev server: http://127.0.0.1:5173 (chat API cez Vite middleware).

Produkcia lokálne: `npm run build && npm start` (tsx static server + `/api/chat`).

Publikovaný Cursor Apps host servíruje `dist/` + Web handlery v `api/` (`POST /api/chat`, `GET /api/status`, `GET /api/out`). Build zároveň zapíše SPA `index.html` pod každú kategóriu (`/notebooky`, …), aby deep linky nepadali na 404.

Host spúšťa `api/` v čistom Node ESM bez bundlera. Relatívne importy v `api/`, `server/` a v súboroch, ktoré používajú (napr. `src/lib/recommend.ts`), preto musia mať príponu `.js`. Stráži to `npm run check:api`, ktorý beží aj ako súčasť buildu.

## Secrets (publikovaná app)

V Cursor Apps nastav `OPENAI_API_KEY` a `AFFILIATE_ID`. Bez kľúčov ostáva ukážkový katalóg (rule-based matching — nie náhodný výber).

## Affiliate ID

`AFFILIATE_ID` sa číta **len na serveri** (`server/affiliate.ts`) pri redirecte `/api/out?id=<productId>` (allowlist z katalógu — žiadny open redirect). Chat, porovnanie aj landing CTAs idú cez `/api/out`, takže aj offline/rule-based tipy dostanú partner ID keď je secret nastavený. Do client bundle sa ID nevkladá. Bez hodnoty ostáva placeholder `idp=AFFILIATE_ID` (odkaz stále funguje na Alza, ale bez partner atribúcie).
