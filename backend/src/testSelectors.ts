import axios from 'axios';
import * as cheerio from 'cheerio';

export async function testSelectorsOnUrl(url: string, selectors: any) {
  const resp = await axios.get(url, { timeout: 10000 });
  const $ = cheerio.load(resp.data);
  const listSel = selectors.list || 'body';
  const items: any[] = [];
  $(listSel).each((i, el) => {
    const $el = $(el);
    const title = selectors.title ? $el.find(selectors.title).text().trim() : $el.text().trim();
    const price = selectors.price ? $el.find(selectors.price).text().trim() : '';
    const linkEl = selectors.link ? $el.find(selectors.link).attr('href') : null;
    items.push({ title, price, link: linkEl });
  });
  return items.slice(0, 20);
}

export function validateSelectors(obj: any) {
  if (!obj) return { ok: false, error: 'no selectors' };
  if (typeof obj !== 'object') return { ok: false, error: 'selectors must be object' };
  if (!obj.title && !obj.price && !obj.link) return { ok: false, error: 'selectors should include at least one of title, price, link' };
  return { ok: true };
}

