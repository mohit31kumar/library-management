import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { nowIST, getISTDateString } from '@/lib/timezone';

export async function GET() {
  try {
    const now = nowIST();
    const labels: string[] = [];
    const data: number[] = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(now.getDate() - i);
      const dateStr = getISTDateString(date);
      labels.push(dateStr);

      const count = await prisma.log.count({
        where: {
          entryDate: {
            gte: new Date(`${dateStr}T00:00:00`),
            lt: new Date(`${dateStr}T23:59:59`),
          },
        },
      });
      data.push(count);
    }

    return NextResponse.json({ labels, data });
  } catch (error) {
    console.error('Daily entries error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}