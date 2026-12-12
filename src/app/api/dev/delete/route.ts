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

export async function POST(request: NextRequest) {
  try {
    const cookie = request.headers.get('cookie') || '';
    if (!cookie.includes('dev_auth=true')) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const targetPath = body.path;

    if (!targetPath) {
      return NextResponse.json({ success: false, message: 'Path required' }, { status: 400 });
    }

    const safePath = validatePath(targetPath);
    const stat = await fs.stat(safePath);

    if (stat.isDirectory()) {
      await fs.rm(safePath, { recursive: true });
    } else {
      await fs.unlink(safePath);
    }

    return NextResponse.json({ success: true, message: 'Deleted successfully' });
  } catch (error) {
    console.error('Delete error:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Delete failed' },
      { status: 500 }
    );
  }
}