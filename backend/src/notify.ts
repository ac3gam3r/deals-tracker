import webpush from 'web-push';
import nodemailer from 'nodemailer';
import prisma from './prismaClient';

const VAPID_PUBLIC = process.env.WEB_PUSH_PUBLIC;
const VAPID_PRIVATE = process.env.WEB_PUSH_PRIVATE;
const WEB_PUSH_SUBJECT = process.env.WEB_PUSH_SUBJECT || 'mailto:you@example.com';

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails(WEB_PUSH_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
}

async function sendNotificationWithRetry(sub: any, payload: any, retries = 2) {
  const push = JSON.parse(sub.keys);
  try {
    await webpush.sendNotification(push, JSON.stringify(payload));
    return true;
  } catch (e: any) {
    // If 404/410 or endpoint gone, signal to prune
    const status = e?.statusCode || e?.status;
    if (status === 404 || status === 410) {
      return 'prune';
    }
    if (retries > 0) {
      await new Promise(r => setTimeout(r, 500));
      return sendNotificationWithRetry(sub, payload, retries - 1);
    }
    console.warn('push final fail', e?.message || e);
    return false;
  }
}

export async function sendWebPush(payload: any) {
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return;
  const subs = await prisma.pushSubscription.findMany();
  const toPrune: number[] = [];
  await Promise.all(subs.map(async s => {
    try {
      const res = await sendNotificationWithRetry(s, payload);
      if (res === 'prune') toPrune.push(s.id);
    } catch (e) {
      console.warn('push failed', e);
    }
  }));
  if (toPrune.length) {
    await prisma.pushSubscription.deleteMany({ where: { id: { in: toPrune } } });
  }
}

export async function sendEmailAlert(subject: string, text: string) {
  if (!process.env.SMTP_HOST) return;
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
  });
  await transporter.sendMail({ from: process.env.SMTP_USER || 'no-reply@example.com', to: process.env.ALERT_EMAIL || process.env.SMTP_USER, subject, text });
}

function formatAlertMessage(alert: any) {
  const title = alert.title || `Item ${alert.itemId}`;
  const body = alert.alertType === 'PRICE_DROP'
    ? `Price dropped from ${alert.oldPrice} to ${alert.newPrice}`
    : `New match found`;
  const url = alert.productLink || '';
  return { title, body, url };
}

export async function notifyAlert(alert: any) {
  const msg = formatAlertMessage(alert);
  const payload = { title: msg.title, body: msg.body, url: msg.url, alert };
  await sendWebPush(payload).catch(() => {});
  await sendEmailAlert(`Deal Tracker: ${msg.title}`, `${msg.body}\n${msg.url}`).catch(() => {});
}

export async function listSubscriptions() {
  return prisma.pushSubscription.findMany();
}

export async function sendTestNotification(subId: number, payload: any) {
  const sub = await prisma.pushSubscription.findUnique({ where: { id: subId } });
  if (!sub) throw new Error('not found');
  return sendNotificationWithRetry(sub, payload);
}
