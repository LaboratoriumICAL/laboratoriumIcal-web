import { NextRequest, NextResponse } from 'next/server'
import { getCloudflareContext } from '@opennextjs/cloudflare'

const CONTENT_TYPES: Record<string, string> = {
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pdf': 'application/pdf',
}

/** Ambil nama file saja (tanpa direktori) dan tolak yang berbahaya -- pengganti path.basename. */
export function sanitizeFileName(raw: string): string | null {
  const base = raw.replace(/\\/g, '/').split('/').pop() || ''
  if (!base || base === '.' || base === '..' || base.includes('\0')) return null
  return base
}

function extOf(name: string): string {
  const i = name.lastIndexOf('.')
  return i >= 0 ? name.slice(i).toLowerCase() : ''
}

/**
 * Mengambil file statis dari folder public (/template atau /modul) lewat binding ASSETS Cloudflare
 * (atau lewat fetch ke origin yang sama saat `next dev` biasa), lalu mengirimnya sebagai attachment.
 * Tidak memakai fs/path/process.cwd supaya jalan di Workers.
 */
export async function downloadPublicFile(req: NextRequest, folder: 'template' | 'modul'): Promise<NextResponse> {
  const fileParam = req.nextUrl.searchParams.get('file')
  if (!fileParam) {
    return NextResponse.json({ error: 'Parameter file wajib disertakan' }, { status: 400 })
  }

  const safeFileName = sanitizeFileName(fileParam)
  if (!safeFileName) {
    return NextResponse.json({ error: 'Nama file tidak valid' }, { status: 400 })
  }

  const assetUrl = new URL(`/${folder}/${encodeURIComponent(safeFileName)}`, req.nextUrl.origin)

  let upstream: Response
  try {
    let assets: { fetch: (r: Request | string | URL) => Promise<Response> } | undefined
    try {
      assets = (getCloudflareContext().env as any)?.ASSETS
    } catch {
      assets = undefined
    }
    upstream = assets ? await assets.fetch(new Request(assetUrl)) : await fetch(assetUrl)
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Gagal mengunduh file' }, { status: 500 })
  }

  if (!upstream.ok || !upstream.body) {
    return NextResponse.json({ error: 'File tidak ditemukan di server' }, { status: 404 })
  }

  const headers: Record<string, string> = {
    'Content-Type': CONTENT_TYPES[extOf(safeFileName)] || 'application/octet-stream',
    'Content-Disposition': `attachment; filename="${safeFileName.replace(/[^\x20-\x7E]/g, '_').replace(/"/g, '')}"; filename*=UTF-8''${encodeURIComponent(safeFileName)}`,
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
  }
  const len = upstream.headers.get('content-length')
  if (len) headers['Content-Length'] = len

  return new NextResponse(upstream.body, { status: 200, headers })
}
