import { resolveOutbound } from '../server/outbound'
import { CATALOG } from '../src/data/catalog'

let failed = 0

function assert(cond: boolean, msg: string) {
  if (!cond) {
    failed += 1
    console.error(`FAIL: ${msg}`)
  } else {
    console.log(`ok: ${msg}`)
  }
}

const sample = CATALOG[0]
assert(Boolean(sample), 'catalog has products')

const bad = resolveOutbound('')
assert(!bad.ok && bad.status === 400, 'empty id → 400')

const weird = resolveOutbound('../etc/passwd')
assert(!weird.ok && weird.status === 400, 'path traversal id → 400')

const missing = resolveOutbound('no-such-product-zzz')
assert(!missing.ok && missing.status === 404, 'unknown id → 404')

if (sample) {
  const ok = resolveOutbound(sample.id)
  assert(ok.ok === true, `known id ${sample.id} resolves`)
  if (ok.ok) {
    assert(ok.destination.startsWith('https://www.alza.sk/'), 'destination is Alza')
    assert(ok.destination.includes('idp='), 'destination has idp')
    assert(ok.productId === sample.id, 'productId echoed')
  }
}

if (failed > 0) {
  console.error(`\n${failed} assertion(s) failed`)
  process.exit(1)
}
console.log('\nsmoke-outbound: all good')
