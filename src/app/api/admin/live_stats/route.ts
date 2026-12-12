import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { nowIST, getISTDateString } from '@/lib/timezone';

export async function GET() {
  try {
    const now = nowIST();
    const todayStr = getISTDateString(now);

    const [currentlyInside, todayEntries] = await Promise.all([
      prisma.log.count({
        where: {
          exitDate: null,
        },
      }),
      prisma.log.count({
        where: {
          entryDate: {
            gte: new Date(`${todayStr}T00:00:00`),
            lt: new Date(`${todayStr}T23:59:59`),
          },
        },
      }),
    ]);

    return NextResponse.json({
      currentlyInside,
      todayEntries,
    });
  } catch (error) {
    console.error('Live stats error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}