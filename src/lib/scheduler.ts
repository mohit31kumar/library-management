import cron from 'node-cron';
import { prisma } from '@/lib/db';
import { nowIST, getISTDateString, getISTTimeString, getAutoExitTime } from '@/lib/timezone';

let scheduledTask: ReturnType<typeof cron.schedule> | null = null;

export function startScheduler() {
  if (scheduledTask) {
    scheduledTask.stop();
  }

  const { hour, minute } = getAutoExitTime();
  const cronExpression = `${minute} ${hour} * * *`;

  scheduledTask = cron.schedule(cronExpression, async () => {
    console.log('[Scheduler] Running auto-exit job at', new Date().toISOString());
    await autoExitAll();
  }, {
    timezone: 'Asia/Kolkata',
  });

  console.log(`[Scheduler] Auto-exit scheduled for ${hour}:${minute} IST daily`);
}

export async function autoExitAll() {
  try {
    const openLogs = await prisma.log.findMany({
      where: {
        exitDate: null,
      },
    });

    const now = nowIST();
    const dateStr = getISTDateString(now);
    const timeStr = getISTTimeString(now);

    for (const log of openLogs) {
      await prisma.log.update({
        where: { id: log.id },
        data: {
          exitDate: new Date(`${dateStr}T${timeStr}`),
          exitTime: new Date(`${dateStr}T${timeStr}`),
        },
      });
    }

    console.log(`[Scheduler] Auto-exited ${openLogs.length} users at ${timeStr} IST`);
  } catch (error) {
    console.error('[Scheduler] Auto-exit error:', error);
  }
}

export async function cleanupStaleLogs() {
  try {
    const now = nowIST();
    const todayStr = getISTDateString(now);

    const staleLogs = await prisma.log.findMany({
      where: {
        exitDate: null,
        entryDate: { lt: new Date(`${todayStr}T00:00:00`) },
      },
    });

    for (const log of staleLogs) {
      const entryDateStr = getISTDateString(log.entryDate);
      const entryTimeStr = getISTTimeString(log.entryDate);

      await prisma.log.update({
        where: { id: log.id },
        data: {
          exitDate: new Date(`${entryDateStr}T${entryTimeStr}`),
          exitTime: new Date(`${entryDateStr}T${entryTimeStr}`),
        },
      });
    }

    console.log(`[Scheduler] Cleaned up ${staleLogs.length} stale logs from previous days`);
  } catch (error) {
    console.error('[Scheduler] Cleanup error:', error);
  }
}

export function stopScheduler() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}