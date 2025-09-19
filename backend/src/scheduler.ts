import cron from 'node-cron';
import { runFullScrapeOnce } from './scraper';
import prisma from './prismaClient';

export function startScheduler() {
  const min = process.env.SCRAPE_EVERY_MIN ? parseInt(process.env.SCRAPE_EVERY_MIN) : 60;
  const schedule = process.env.CRON_SCHEDULE || `*/${min} * * * *`;
  console.log('Starting scheduler with', schedule);
  cron.schedule(schedule, async () => {
    console.log('Scheduled scrape starting');
    try {
      const results = await runFullScrapeOnce();
      console.log('Scheduled scrape finished, results:', results.length);
      // TODO: deliver notifications (web-push/email)
    } catch (e) {
      console.error('Scheduled scrape error', e);
    }
  });
}
