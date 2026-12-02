import { NextRequest } from 'next/server'
import { downloadPublicFile } from '../../../lib/assetDownload'

// Tidak memakai fs/path/process.cwd (tidak tersedia di Cloudflare Workers).
// File diambil dari binding ASSETS lewat helper bersama, validasi nama file ada di sana.
export async function GET(req: NextRequest) {
  return downloadPublicFile(req, 'template')
}
