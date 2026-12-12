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

    const formData = await request.formData();
    const file = formData.get('file') as File;
    const targetPath = formData.get('path') as string || '';

    if (!file) {
      return NextResponse.json({ success: false, message: 'No file provided' }, { status: 400 });
    }

    const safePath = validatePath(targetPath);
    await fs.mkdir(safePath, { recursive: true });

    const filePath = path.join(safePath, file.name);
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(filePath, buffer);

    return NextResponse.json({ success: true, message: 'File uploaded successfully' });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Upload failed' },
      { status: 500 }
    );
  }
}