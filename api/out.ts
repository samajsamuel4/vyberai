import { resolveOutbound } from '../server/outbound.js'

/**
 * Published Cursor Apps / Vercel host — Web Request handler.
 * GET /api/out?id=<catalogProductId> → 302 Alza affiliate URL.
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const result = resolveOutbound(url.searchParams.get('id'))

  if (!result.ok) {
    return new Response(JSON.stringify({ error: result.error }), {
      status: result.status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'private, no-store',
      },
    })
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: result.destination,
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
    },
  })
}
