import { NextRequest } from 'next/server'
import { downloadPublicFile } from '../../../lib/assetDownload'

// Pengganti aturan header `/modul/*?download=1` (Content-Disposition: attachment) di next.config.mjs,
// karena public/_headers di Cloudflare tidak bisa mencocokkan query string.
export async function GET(req: NextRequest) {
  return downloadPublicFile(req, 'modul')
}
