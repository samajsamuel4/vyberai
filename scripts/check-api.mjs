/**
 * Loads the api/ handlers the way the published host runs them: each file is
 * transpiled on its own and imported by plain Node ESM, with no bundler or tsx.
 * Vite and tsx accept relative imports without a file extension; Node does not,
 * so such an import works locally and crashes every request once published.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tmpRoot = path.join(root, 'node_modules', '.tmp')
mkdirSync(tmpRoot, { recursive: true })
const out = mkdtempSync(path.join(tmpRoot, 'api-check-'))

// Match the published runtime: no simulated dev viewer, never a paid LLM call.
process.env.VERCEL = '1'
process.env.AFFILIATE_ID = 'check-partner-id'
delete process.env.OPENAI_API_KEY

const ORIGIN = 'https://vyberai.apps.grok.bot'
// The host forwards requests under its own hostname, not the public one.
const HOST = 'provider-host.example'

function chatRequest(body, origin = ORIGIN) {
  return new Request(`https://${HOST}/api/chat`, {
    method: 'POST',
    headers: { host: HOST, origin, 'content-type': 'application/json' },
    body,
  })
}

try {
  const entries = readdirSync(path.join(root, 'api')).filter((f) => f.endsWith('.ts'))
  execFileSync(
    process.execPath,
    [
      path.join(root, 'node_modules', 'typescript', 'bin', 'tsc'),
      ...entries.map((f) => path.join('api', f)),
      '--ignoreConfig',
      ...['--outDir', out, '--rootDir', '.'],
      ...['--module', 'esnext', '--moduleResolution', 'bundler', '--target', 'es2023'],
      ...['--types', 'node'],
      '--skipLibCheck',
    ],
    { cwd: root, stdio: 'inherit' },
  )
  writeFileSync(path.join(out, 'package.json'), '{"type":"module"}')

  const handlers = {}
  for (const file of entries) {
    const name = path.basename(file, '.ts')
    handlers[name] = await import(pathToFileURL(path.join(out, 'api', `${name}.js`)).href)
    console.log(`ok: api/${name} loads in plain Node`)
  }

  const status = await handlers.status.GET()
  assert.equal(status.status, 200)
  assert.deepEqual(await status.json(), { affiliateConfigured: true, openaiConfigured: false })
  console.log('ok: GET /api/status')

  const question = JSON.stringify({
    messages: [{ role: 'user', text: 'notebook do 800 € na školu' }],
  })
  const chat = await handlers.chat.POST(chatRequest(question))
  assert.equal(chat.status, 200)
  const reply = await chat.json()
  assert.equal(reply.mode, 'fallback')
  assert.ok(reply.recommendations.length > 0, 'chat returns tips')
  for (const rec of reply.recommendations) {
    const link = new URL(rec.affiliateUrl, `https://${HOST}`)
    assert.equal(link.pathname, '/api/out')
    const redirect = await handlers.out.GET(new Request(link))
    assert.equal(redirect.status, 302)
    const url = new URL(redirect.headers.get('location'))
    assert.equal(url.origin, 'https://www.alza.sk')
    assert.equal(url.searchParams.get('idp'), 'check-partner-id')
  }
  console.log('ok: POST /api/chat tips redirect to Alza with the server affiliate ID')

  const invalid = await handlers.chat.POST(chatRequest('{'))
  assert.equal(invalid.status, 400)
  const foreign = await handlers.chat.POST(chatRequest(question, 'https://other.example'))
  assert.equal(foreign.status, 403)
  console.log('ok: POST /api/chat rejects invalid JSON and foreign origins')
} finally {
  rmSync(out, { recursive: true, force: true })
}
