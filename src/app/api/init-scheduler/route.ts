import { startScheduler, cleanupStaleLogs } from '@/lib/scheduler';

startScheduler();
cleanupStaleLogs();

export const GET = async () => {
  return new Response('Scheduler started', { status: 200 });
};