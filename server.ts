import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, 'dist')
const PORT = Number(process.env.PORT ?? 4173)
const PAGE_DESCRIPTIONS: Readonly<Record<string, string>> = {
  '/profile':
    'Due to popular demand, here is a profile only editor to customize a coop-style profile.',
}
const DESCRIPTION_TAGS =
  /(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*"/g
const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}

const escapeAttribute = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')

interface Pages {
  modified: number
  index: string
  routes: Map<string, string>
}

let cached: Pages | null = null

async function loadPages(): Promise<Pages> {
  const file = path.join(ROOT, 'index.html')
  const { mtimeMs } = await stat(file)
  if (cached?.modified === mtimeMs) return cached
  const index = await readFile(file, 'utf8')
  const tags = index.match(DESCRIPTION_TAGS)?.length ?? 0
  if (tags !== 3) {
    throw new Error(`index.html has ${tags} description tags, expected 3`)
  }
  cached = {
    modified: mtimeMs,
    index,
    routes: new Map(
      Object.entries(PAGE_DESCRIPTIONS).map(([route, description]) => [
        route,
        index.replace(
          DESCRIPTION_TAGS,
          (_, open: string) => `${open}${escapeAttribute(description)}"`,
        ),
      ]),
    ),
  }
  return cached
}

await loadPages()

function sendHtml(res: ServerResponse, html: string, head: boolean): void {
  res.writeHead(200, {
    'Content-Type': CONTENT_TYPES['.html'],
    'Cache-Control': 'no-cache',
  })
  res.end(head ? undefined : html)
}

async function handle(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  const head = req.method === 'HEAD'
  let pathname: string
  try {
    pathname = decodeURIComponent(
      new URL(req.url ?? '/', 'http://localhost').pathname,
    )
  } catch {
    res.writeHead(400).end()
    return
  }
  if (pathname.includes('\0')) {
    res.writeHead(400).end()
    return
  }

  const pages = await loadPages()
  const page = pages.routes.get(pathname.replace(/\/+$/, ''))
  if (page !== undefined) {
    sendHtml(res, page, head)
    return
  }

  const file = path.join(ROOT, pathname)
  const info = file.startsWith(ROOT + path.sep)
    ? await stat(file).catch(() => null)
    : null
  if (!info?.isFile()) {
    sendHtml(res, pages.index, head)
    return
  }
  const modified = info.mtime.toUTCString()
  const hashed = pathname.startsWith('/assets/')
  if (!hashed && req.headers['if-modified-since'] === modified) {
    res.writeHead(304).end()
    return
  }
  res.writeHead(200, {
    'Content-Type':
      CONTENT_TYPES[path.extname(file).toLowerCase()] ??
      'application/octet-stream',
    'Content-Length': info.size,
    ...(hashed
      ? { 'Cache-Control': 'public, max-age=31536000, immutable' }
      : { 'Last-Modified': modified }),
  })
  if (head) {
    res.end()
    return
  }
  createReadStream(file)
    .on('error', () => res.destroy())
    .pipe(res)
}

createServer((req, res) => {
  handle(req, res).catch(() => {
    if (res.headersSent) res.destroy()
    else res.writeHead(500).end()
  })
}).listen(PORT)
