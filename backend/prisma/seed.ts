import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const item = await prisma.item.upsert({ where: { id: 1 }, update: {}, create: { name: 'Samsung Galaxy S25', tags: 'phone,samsung', isActive: true } });

  const site = await prisma.site.upsert({ where: { id: 1 }, update: {}, create: {
    name: 'Example Search',
    baseUrl: 'https://example.com',
    type: 'search',
    selectors: JSON.stringify({
      list: '.result-card',
      title: '.result-title',
      price: '.result-price',
      link: '.result-title a',
      nextPage: "a[rel='next']",
      priceRegex: "\\$([0-9.,]+)"
    }),
    searchTemplate: 'https://example.com/search?q={{query}}',
    throttleMs: 1000,
    maxPages: 1,
  }});

  console.log({ item, site });
}

main().catch(e => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
