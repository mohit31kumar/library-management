import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { nowIST, getISTDateString } from '@/lib/timezone';

export async function GET() {
  try {
    const now = nowIST();
    const labels: string[] = [];
    const data: number[] = [];

    for (let i = 7; i >= 0; i--) {
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - (now.getDay() + 7 * i));
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);

      const startStr = getISTDateString(weekStart);
      const endStr = getISTDateString(weekEnd);
      labels.push(`${startStr} to ${endStr}`);

      const count = await prisma.log.count({
        where: {
          entryDate: { gte: weekStart, lte: weekEnd },
        },
      });
      data.push(count);
    }

    return NextResponse.json({ labels, data });
  } catch (error) {
    console.error('Weekly entries error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}