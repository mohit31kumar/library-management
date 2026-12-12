import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { nowIST } from '@/lib/timezone';

export async function GET() {
  try {
    const now = nowIST();
    const labels: string[] = [];
    const data: number[] = [];

    for (let i = 11; i >= 0; i--) {
      const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59);

      const monthLabel = monthStart.toLocaleString('default', { month: 'short', year: 'numeric' });
      labels.push(monthLabel);

      const count = await prisma.log.count({
        where: {
          entryDate: { gte: monthStart, lte: monthEnd },
        },
      });
      data.push(count);
    }

    return NextResponse.json({ labels, data });
  } catch (error) {
    console.error('Monthly entries error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}