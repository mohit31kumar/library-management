import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ regNo: string }> }
) {
  try {
    const { regNo } = await params;
    const fullRegNo = decodeURIComponent(regNo);

    const logs = await prisma.log.findMany({
      where: { fullRegNo },
      orderBy: { entryDate: 'desc' },
    });

    return NextResponse.json(
      logs.map((log) => ({
        id: log.id,
        fullRegNo: log.fullRegNo,
        name: log.name,
        branch: log.branch,
        year: log.year,
        email: log.email,
        entryDate: log.entryDate,
        entryTime: log.entryTime,
        exitDate: log.exitDate,
        exitTime: log.exitTime,
        role: log.role,
      }))
    );
  } catch (error) {
    console.error('User history error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}