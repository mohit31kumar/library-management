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
    const targetPath = searchParams.get('path') || '';

    const safePath = validatePath(targetPath);
    const entries = await fs.readdir(safePath, { withFileTypes: true });

    const files = await Promise.all(
      entries.map(async (entry) => {
        const fullPath = path.join(safePath, entry.name);
        const relativePath = path.relative(BASE_DIR, fullPath);
        let size: number | undefined;
        let modified: string | undefined;

        if (entry.isFile()) {
          const stats = await fs.stat(fullPath);
          size = stats.size;
          modified = stats.mtime.toISOString();
        }

        return {
          name: entry.name,
          path: relativePath,
          isDirectory: entry.isDirectory(),
          size,
          modified,
        };
      })
    );

    files.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    return NextResponse.json(files);
  } catch (error) {
    console.error('List files error:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Failed to list files' },
      { status: 500 }
    );
  }
}