import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { nowIST, getISTDateString, getISTTimeString, isLibraryOpen } from '@/lib/timezone';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { regCode, role } = body;

    if (!regCode || !role) {
      return NextResponse.json(
        { success: false, message: 'Registration code and role are required' },
        { status: 400 }
      );
    }

    const cleanRegCode = regCode.trim();

    let user: { fullRegNo: string; name: string; branch?: string; year?: string; email?: string } | null = null;

    if (role === 'Student') {
      if (!/^\d{5}$/.test(cleanRegCode)) {
        return NextResponse.json(
          { success: false, message: 'Enter a valid 5-digit code for Student' },
          { status: 400 }
        );
      }
      const student = await prisma.student.findFirst({
        where: { fullRegNo: { endsWith: cleanRegCode } },
      });
      if (student) {
        user = {
          fullRegNo: student.fullRegNo,
          name: student.name,
          branch: student.branch || undefined,
          year: student.year || undefined,
        };
      }
    } else if (role === 'Faculty') {
      if (!/^\d{4}$/.test(cleanRegCode)) {
        return NextResponse.json(
          { success: false, message: 'Enter a valid 4-digit code for Faculty' },
          { status: 400 }
        );
      }
      const faculty = await prisma.faculty.findUnique({
        where: { fullRegNo: cleanRegCode },
      });
      if (faculty) {
        user = {
          fullRegNo: faculty.fullRegNo,
          name: faculty.name,
          email: faculty.email || undefined,
        };
      }
    } else {
      return NextResponse.json(
        { success: false, message: 'Invalid role selected' },
        { status: 400 }
      );
    }

    if (!user) {
      return NextResponse.json(
        { success: false, message: `No ${role} found with that code` },
        { status: 404 }
      );
    }

    if (!isLibraryOpen()) {
      return NextResponse.json(
        { success: false, message: 'Library is closed. Operating hours: 7:00 AM - 8:00 PM IST' },
        { status: 400 }
      );
    }

    const openLog = await prisma.log.findFirst({
      where: {
        fullRegNo: user.fullRegNo,
        exitDate: null,
      },
    });

    const now = nowIST();
    const dateStr = getISTDateString(now);
    const timeStr = getISTTimeString(now);

    if (openLog) {
      if (openLog.role !== role) {
        return NextResponse.json(
          { success: false, message: `Role mismatch. You entered as ${openLog.role}.` },
          { status: 400 }
        );
      }

      await prisma.log.update({
        where: { id: openLog.id },
        data: {
          exitDate: new Date(`${dateStr}T${timeStr}`),
          exitTime: new Date(`${dateStr}T${timeStr}`),
        },
      });

      return NextResponse.json({
        success: true,
        action: 'exit',
        message: `${user.name} (${role}) - Exit recorded at ${timeStr}`,
        user: { fullRegNo: user.fullRegNo, name: user.name },
        timestamp: { date: dateStr, time: timeStr },
      });
    } else {
      await prisma.log.create({
        data: {
          fullRegNo: user.fullRegNo,
          name: user.name,
          branch: user.branch || 'N/A',
          year: user.year || 'N/A',
          email: user.email || null,
          entryDate: new Date(`${dateStr}T${timeStr}`),
          entryTime: new Date(`${dateStr}T${timeStr}`),
          role,
        },
      });

      return NextResponse.json({
        success: true,
        action: 'entry',
        message: `${user.name} (${role}) - Entry recorded at ${timeStr}`,
        user: { fullRegNo: user.fullRegNo, name: user.name },
        timestamp: { date: dateStr, time: timeStr },
      });
    }
  } catch (error) {
    console.error('Check error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}