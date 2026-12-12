import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import * as XLSX from 'xlsx';
import { nowIST, getISTDateString } from '@/lib/timezone';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get('date') || getISTDateString(nowIST());

    const logs = await prisma.log.findMany({
      where: {
        entryDate: {
          gte: new Date(`${dateParam}T00:00:00`),
          lt: new Date(`${dateParam}T23:59:59`),
        },
      },
      orderBy: { entryTime: 'asc' },
    });

    const data = logs.map((log) => ({
      'Registration No': log.fullRegNo,
      Name: log.name,
      Branch: log.branch,
      Year: log.year,
      Email: log.email,
      'Entry Date': log.entryDate.toISOString().split('T')[0],
      'Entry Time': log.entryTime.toISOString().split('T')[1]?.substring(0, 8),
      'Exit Date': log.exitDate ? log.exitDate.toISOString().split('T')[0] : '',
      'Exit Time': log.exitTime ? log.exitTime.toISOString().split('T')[1]?.substring(0, 8) : '',
      Role: log.role,
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Daily Logs');

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="daily_logs_${dateParam}.xlsx"`,
      },
    });
  } catch (error) {
    console.error('Export daily error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}