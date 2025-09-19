const { runFullScrapeOnce } = require('../dist/scraper');
async function main() {
  const res = await runFullScrapeOnce();
  console.log('Scrape results:', res);
}
main().catch(e => { console.error(e); process.exit(1); });
