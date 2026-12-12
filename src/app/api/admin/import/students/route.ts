import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import * as XLSX from 'xlsx';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { success: false, message: 'No file uploaded' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(sheet);

    let imported = 0;
    let skipped = 0;

    for (const row of jsonData as Record<string, unknown>[]) {
      const fullRegNo = String(row['full_reg_no'] || row['Full Reg No'] || row['Registration Number'] || '').trim();
      const name = String(row['name'] || row['Name'] || '').trim();
      const branch = String(row['branch'] || row['Branch'] || '').trim() || null;
      const year = String(row['year'] || row['Year'] || '').trim() || null;

      if (!fullRegNo || !name) {
        skipped++;
        continue;
      }

      try {
        await prisma.student.upsert({
          where: { fullRegNo },
          update: { name, branch, year },
          create: { fullRegNo, name, branch, year },
        });
        imported++;
      } catch {
        skipped++;
      }
    }

    return NextResponse.json({
      success: true,
      message: `Imported: ${imported}, Skipped: ${skipped}`,
    });
  } catch (error) {
    console.error('Import students error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}