import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const BASE_DIR = process.env.DEV_BASE_DIR || '/home/mohit/Desktop/library-management';

function validatePath(requestedPath: string): string {
  const resolved = path.resolve(BASE_DIR, requestedPath);
  const baseResolved = path.resolve(BASE_DIR);
  if (!resolved.startsWith(baseResolved)) {
    throw new Error('Access denied: Path traversal attempt');
  }
  return resolved;
}

export async function GET(request: NextRequest) {
  try {
    const cookie = request.headers.get('cookie') || '';
    if (!cookie.includes('dev_auth=true')) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const targetPath = searchParams.get('path');

    if (!targetPath) {
      return NextResponse.json({ success: false, message: 'Path required' }, { status: 400 });
    }

    const safePath = validatePath(targetPath);
    const stat = await fs.stat(safePath);

    if (stat.isDirectory()) {
      return NextResponse.json({ success: false, message: 'Cannot download directory' }, { status: 400 });
    }

    const fileBuffer = await fs.readFile(safePath);
    const fileName = path.basename(safePath);

    return new NextResponse(fileBuffer, {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    });
  } catch (error) {
    console.error('Download error:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Download failed' },
      { status: 500 }
    );
  }
}