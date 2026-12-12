import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET() {
  try {
    const activeUsers = await prisma.log.findMany({
      where: {
        exitDate: null,
      },
      select: {
        fullRegNo: true,
        name: true,
        role: true,
        entryDate: true,
        entryTime: true,
      },
      orderBy: { entryTime: 'asc' },
    });

    return NextResponse.json(
      activeUsers.map((user) => ({
        fullRegNo: user.fullRegNo,
        name: user.name,
        role: user.role,
        entryDate: user.entryDate,
        entryTime: user.entryTime,
      }))
    );
  } catch (error) {
    console.error('Active users error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}