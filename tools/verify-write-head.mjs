/** 临时验证：写字表页使用独立页头（WriteTableHead）后渲染是否正常 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOT = path.join(ROOT, 'work', 'shots', 'write-head-check.png');

const BROWSER_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const executablePath = BROWSER_CANDIDATES.find((p) => fs.existsSync(p));
if (!executablePath) throw new Error('未找到 Chrome / Edge');

const browser = await puppeteer.launch({ executablePath, headless: 'new' });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 1600 });
  await page.goto('http://localhost:5274/#/xiezibiao', { waitUntil: 'networkidle0' });
  await page.waitForSelector('.card-page .page-title', { timeout: 15000 });
  const info = await page.evaluate(() => ({
    title: document.querySelector('.card-page .page-title')?.textContent,
    fields: [...document.querySelectorAll('.card-page .head-fields span')].map((s) => s.textContent),
    titleFontSize: getComputedStyle(document.querySelector('.card-page .page-title')).fontSize,
  }));
  console.log('写字表页头:', JSON.stringify(info, null, 2));
  fs.mkdirSync(path.dirname(SHOT), { recursive: true });
  await page.screenshot({ path: SHOT });
  console.log('截图已保存:', SHOT);
} finally {
  await browser.close();
}
