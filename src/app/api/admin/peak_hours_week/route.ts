import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { nowIST } from '@/lib/timezone';

export async function GET() {
  try {
    const now = nowIST();
    const oneWeekAgo = new Date(now);
    oneWeekAgo.setDate(now.getDate() - 7);

    const logs = await prisma.log.findMany({
      where: {
        entryDate: { gte: oneWeekAgo },
      },
      select: { entryTime: true },
    });

    const hourCounts: Record<number, number> = {};
    for (let h = 0; h < 24; h++) hourCounts[h] = 0;

    logs.forEach((log) => {
      const hour = new Date(log.entryTime).getHours();
      hourCounts[hour]++;
    });

    return NextResponse.json(
      Object.entries(hourCounts).map(([hour, count]) => ({
        hour: parseInt(hour),
        count,
      }))
    );
  } catch (error) {
    console.error('Peak hours error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}