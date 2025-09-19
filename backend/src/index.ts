import express from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';
import morgan from 'morgan';
import prisma from './prismaClient';
import { runFullScrapeOnce } from './scraper';
import { startScheduler } from './scheduler';

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(morgan('dev'));

app.get('/health', (req, res) => res.json({ ok: true }));

app.get('/items', async (req, res) => {
  const page = parseInt((req.query.page as string) || '1');
  const limit = Math.min(parseInt((req.query.limit as string) || '50'), 200);
  const skip = (page - 1) * limit;
  const q = (req.query.q as string) || undefined;
  const where = q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { tags: { contains: q, mode: 'insensitive' } }] } : undefined;
  const items = await prisma.item.findMany({ where: where as any, orderBy: { createdAt: 'desc' }, skip, take: limit });
  res.json({ page, limit, data: items });
});

app.post('/items', async (req, res) => {
  const { name, tags, isActive } = req.body;
  const item = await prisma.item.create({ data: { name, tags: tags || [], isActive: isActive ?? true } });
  res.json(item);
});

app.get('/sites', async (req, res) => {
  const page = parseInt((req.query.page as string) || '1');
  const limit = Math.min(parseInt((req.query.limit as string) || '50'), 200);
  const skip = (page - 1) * limit;
  const q = (req.query.q as string) || undefined;
  const where = q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { baseUrl: { contains: q, mode: 'insensitive' } }] } : undefined;
  const sites = await prisma.site.findMany({ where: where as any, orderBy: { createdAt: 'desc' }, skip, take: limit });
  res.json({ page, limit, data: sites });
});

app.post('/sites', async (req, res) => {
  const data = req.body;
  const site = await prisma.site.create({ data });
  res.json(site);
});

app.post('/scrape-now', async (req, res) => {
  try {
    const results = await runFullScrapeOnce();
    res.json({ ok: true, results });
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// Web push subscription endpoints
app.post('/subscribe', async (req, res) => {
  const { endpoint, keys } = req.body;
  if (!endpoint || !keys) return res.status(400).json({ error: 'endpoint and keys required' });
  const s = await prisma.pushSubscription.upsert({ where: { endpoint }, update: { keys: JSON.stringify(keys) }, create: { endpoint, keys: JSON.stringify(keys) } });
  res.json(s);
});

app.post('/unsubscribe', async (req, res) => {
  const { endpoint } = req.body;
  if (!endpoint) return res.status(400).json({ error: 'endpoint required' });
  await prisma.pushSubscription.deleteMany({ where: { endpoint } });
  res.json({ ok: true });
});

// Admin: list subscriptions
import { listSubscriptions, sendTestNotification } from './notify.js';
app.get('/admin/subscriptions', async (req, res) => {
  const subs = await listSubscriptions();
  res.json(subs);
});

app.post('/admin/subscriptions/:id/test', async (req, res) => {
  const id = Number(req.params.id);
  try {
    const ok = await sendTestNotification(id, { title: 'Test notification', body: 'This is a test' });
    res.json({ ok: true, result: ok });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// Manual notify for an alert
app.post('/alerts/:id/notify', async (req, res) => {
  const id = Number(req.params.id);
  const alert = await prisma.alert.findUnique({ where: { id } });
  if (!alert) return res.status(404).json({ error: 'not found' });
  try {
  const { notifyAlert } = await import('./notify.js');
    await notifyAlert(alert);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// Observations (paginated)
app.get('/observations', async (req, res) => {
  const page = parseInt((req.query.page as string) || '1');
  const limit = Math.min(parseInt((req.query.limit as string) || '50'), 200);
  const skip = (page - 1) * limit;
  const obs = await prisma.observation.findMany({ orderBy: { observedAt: 'desc' }, skip, take: limit });
  res.json({ page, limit, data: obs });
});

// Alerts (paginated)
app.get('/alerts', async (req, res) => {
  const page = parseInt((req.query.page as string) || '1');
  const limit = Math.min(parseInt((req.query.limit as string) || '50'), 200);
  const skip = (page - 1) * limit;
  const alerts = await prisma.alert.findMany({ orderBy: { createdAt: 'desc' }, skip, take: limit });
  res.json({ page, limit, data: alerts });
});

// Mark alert as delivered
app.post('/alerts/:id/deliver', async (req, res) => {
  const id = Number(req.params.id);
  const a = await prisma.alert.update({ where: { id }, data: { deliveredAt: new Date() } });
  res.json(a);
});

// Debug: save observation paths (screenshot/html) - in practice writing files should be restricted
app.post('/observations/:id/save-debug', async (req, res) => {
  const id = Number(req.params.id);
  const { screenshotPath, htmlSavedPath } = req.body;
  const o = await prisma.observation.update({ where: { id }, data: { screenshotPath: screenshotPath || null, htmlSavedPath: htmlSavedPath || null } });
  res.json(o);
});

// Test selectors endpoint
import { testSelectorsOnUrl } from './testSelectors';
app.post('/sites/test-selectors', async (req, res) => {
  try {
    const { url, selectors } = req.body;
    if (!url || !selectors) return res.status(400).json({ error: 'url and selectors required' });
    const parsedSelectors = typeof selectors === 'string' ? JSON.parse(selectors) : selectors;
    const results = await testSelectorsOnUrl(url, parsedSelectors);
    res.json({ ok: true, results });
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false, error: String(e) });
  }
});

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`Server running on port ${port}`));
startScheduler();
