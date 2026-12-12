import { NextRequest, NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';

export const dynamic = 'force-dynamic';

const execAsync = promisify(exec);

export async function POST(request: NextRequest) {
  try {
    const cookie = request.headers.get('cookie') || '';
    if (!cookie.includes('dev_auth=true')) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const command = body.command;

    if (!command || typeof command !== 'string') {
      return NextResponse.json({ success: false, message: 'Command required' }, { status: 400 });
    }

    const { stdout, stderr } = await execAsync(command, {
      cwd: '/home/mohit/Desktop/library-management',
      timeout: 30000,
      maxBuffer: 1024 * 1024,
    });

    return NextResponse.json({
      success: true,
      output: stdout || stderr,
    });
  } catch (error) {
    console.error('Terminal error:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Command failed' },
      { status: 500 }
    );
  }
}