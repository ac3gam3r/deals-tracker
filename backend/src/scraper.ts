import prisma from './prismaClient';
import { chromium } from 'playwright';
import axios from 'axios';
import { matchScore, parsePrice } from './utils';
import fs from 'fs';
import path from 'path';

export async function runFullScrapeOnce() {
  const sites = await prisma.site.findMany({ where: { isActive: true } });
  const items = await prisma.item.findMany({ where: { isActive: true } });
  const browser = await chromium.launch({ headless: true });
  type ObservationRow = Awaited<ReturnType<typeof prisma.observation.create>>;
  const results: ObservationRow[] = [];

  for (const site of sites) {
    // robots (simple parser)
    try {
      const robotsUrl = new URL('/robots.txt', site.baseUrl).toString();
  const rtxt = await axios.get(robotsUrl, { timeout: 5000 }).then((r: any) => r.data).catch(() => '');
      if (rtxt) {
        const disallowed = parseRobotsForDisallow(rtxt, '*');
        const testPath = site.searchTemplate ? new URL(site.searchTemplate.replace('{{query}}', ''), site.baseUrl).pathname : new URL(site.baseUrl).pathname;
        if (disallowed.some(d => testPath.startsWith(d))) {
          console.warn('Skipping site due to robots.txt', site.baseUrl);
          continue;
        }
      }
    } catch (e) {
      console.warn('robots check failed', e);
    }

  const context = await browser.newContext({ userAgent: randomUserAgent() });
  const page = await context.newPage();

    function safeSelector(s?: string | null) {
      if (!s) return null;
      const t = String(s).trim();
      return t.length ? t : null;
    }

    async function safeQuery(el: any, sel?: string | null) {
      if (!sel) return null;
      try {
        return await el.$(sel);
      } catch (e) {
        return null;
      }
    }

    if (site.type === 'product') {
      // open baseUrl directly
      await page.goto(site.baseUrl, { timeout: 30000 });
  let selectors: { title?: string; price?: string; link?: string; list?: string; priceRegex?: string } = {};
  try {
    selectors = JSON.parse(site.selectors || '{}');
  } catch (e) {
    selectors = {};
  }
  const titleSel = safeSelector(selectors.title) || 'title';
  const priceSel = safeSelector(selectors.price);
  const title = titleSel ? (await page.textContent(titleSel).catch(() => '') ) : '';
  const priceText = priceSel ? (await page.textContent(priceSel).catch(() => '')) : '';
      const parsed = parsePrice(priceText || '', selectors.priceRegex);
      const productLink = site.baseUrl;
      // match against items
  for (const item of items) {
        const score = matchScore(item.name, title || '');
        if (score >= 0.6) {
          const obs = await prisma.observation.create({ data: {
            siteId: site.id,
            itemId: item.id,
            url: site.baseUrl,
            title: title || '',
            normalizedPrice: parsed?.price ?? null,
            currency: parsed?.currency ?? null,
            rawPriceText: priceText || '',
            productLink,
          }});
          results.push(obs);
        }
      }
    } else {
      // search/list
      const template = site.searchTemplate || site.baseUrl;
  for (const item of items) {
        const q = encodeURIComponent(item.name);
        const url = template.replace('{{query}}', q);
    await page.goto(url, { timeout: 30000 });
  let selectors: { title?: string; price?: string; link?: string; list?: string; priceRegex?: string } = {};
  try {
    selectors = JSON.parse(site.selectors || '{}');
  } catch (e) {
    selectors = {};
  }
  const listSel = safeSelector(selectors.list) || 'body';
  let nodes: any[] = [];
  try {
    nodes = await page.$$(listSel);
  } catch (e) {
    nodes = [];
  }
    const limit = Math.max(1, site.maxPages || 1);
  for (const node of nodes.slice(0, limit)) {
  const titleSel = safeSelector(selectors.title);
  const priceSel = safeSelector(selectors.price);
  const linkSel = safeSelector(selectors.link);
  const titleEl = await safeQuery(node, titleSel);
  const title = titleEl ? (await titleEl.textContent().catch(() => '')) || '' : '';
  const priceEl = await safeQuery(node, priceSel);
  const priceText = priceEl ? (await priceEl.textContent().catch(() => '')) || '' : '';
  let linkEl = null;
  if (linkSel) linkEl = await safeQuery(node, linkSel);
  if (!linkEl) linkEl = await safeQuery(node, 'a');
          let link = linkEl ? await linkEl.getAttribute('href') : null;
          if (link && !link.startsWith('http')) link = new URL(link, site.baseUrl).toString();
          const parsed = parsePrice(priceText || '', selectors.priceRegex);
          const score = matchScore(item.name, title || '');
          if (score >= 0.6) {
            const productLink = link || url;
            // dedupe
            const exists = await prisma.observation.findFirst({ where: { itemId: item.id, siteId: site.id, productLink } });
            if (exists) continue;
            const obs = await prisma.observation.create({ data: {
              siteId: site.id,
              itemId: item.id,
              url,
              title: title || '',
              normalizedPrice: parsed?.price ?? null,
              currency: parsed?.currency ?? null,
              rawPriceText: priceText || '',
              productLink,
            }});
            results.push(obs);
            // price history and alerts
            if (parsed && parsed.price) {
              const last = await prisma.priceHistory.findFirst({ where: { itemId: item.id, siteId: site.id, productLink }, orderBy: { observedAt: 'desc' } });
              await prisma.priceHistory.create({ data: {
                itemId: item.id,
                siteId: site.id,
                productLink,
                title: title || '',
                price: parsed.price,
                currency: parsed.currency || '$'
              }});
              if (last && typeof last.price === 'number') {
                const diff = last.price - parsed.price;
                const pct = diff / last.price;
                if (diff >= 1 || pct >= 0.02) {
                  const alert = await prisma.alert.create({ data: {
                    itemId: item.id,
                    siteId: site.id,
                    productLink,
                    alertType: 'PRICE_DROP',
                    oldPrice: last.price,
                    newPrice: parsed.price
                  }});
                  import('./notify.js').then(m => m.notifyAlert(alert)).catch(() => {});
                }
              } else if (!last) {
                const newAlert = await prisma.alert.create({ data: {
                  itemId: item.id,
                  siteId: site.id,
                  productLink,
                  alertType: 'NEW_MATCH'
                }});
                import('./notify.js').then(m => m.notifyAlert(newAlert)).catch(() => {});
              }
            }
          }
        }
      }
    }

    await page.close();
    await context.close();
  }

  await browser.close();
  return results;
}

function randomUserAgent() {
  const list = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.1 Safari/605.1.15'
  ];
  return list[Math.floor(Math.random() * list.length)];
}

function parseRobotsForDisallow(robotsText: string, agent = '*') {
  const lines = robotsText.split(/\r?\n/).map(l => l.trim());
  const disallow: string[] = [];
  let currentAgents: string[] = [];
  for (const line of lines) {
    if (!line || line.startsWith('#')) continue;
    const [k, ...rest] = line.split(':');
    const key = k.trim().toLowerCase();
    const value = rest.join(':').trim();
    if (key === 'user-agent') {
      currentAgents = [value];
    } else if (key === 'disallow') {
      if (currentAgents.includes(agent) || currentAgents.includes('*')) {
        disallow.push(value || '/');
      }
    }
  }
  return disallow;
}
