import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import * as XLSX from 'xlsx';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('start');
    const endDate = searchParams.get('end');

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: 'Start and end dates required' },
        { status: 400 }
      );
    }

    const logs = await prisma.log.findMany({
      where: {
        entryDate: {
          gte: new Date(`${startDate}T00:00:00`),
          lte: new Date(`${endDate}T23:59:59`),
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
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Logs');

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="logs_${startDate}_to_${endDate}.xlsx"`,
      },
    });
  } catch (error) {
    console.error('Export range error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}