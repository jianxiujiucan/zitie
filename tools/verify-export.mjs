/**
 * 端到端验证脚本（可选）：用无头 Chrome 打开预览页，
 * 验证“导出当前页图片”和“一键生成全部图片（zip）”是否正常工作。
 *
 * 前置：npm install（需要 devDependency puppeteer-core）+ 本机已安装 Chrome/Edge。
 * 用法：
 *   npm run build && npm start            # 另开一个终端，先启动服务
 *   node tools/verify-export.mjs          # 只验证单页导出
 *   node tools/verify-export.mjs --full   # 再验证整年级批量出图（较慢）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'work', 'downloads');
const SHOTS = path.join(ROOT, 'work', 'shots');
const URL = process.env.PREVIEW_URL || 'http://localhost:5274/';
const FULL_RUN = process.argv.includes('--full');

const BROWSER_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

const executablePath = BROWSER_CANDIDATES.find((p) => fs.existsSync(p));
if (!executablePath) throw new Error('未找到 Chrome / Edge，可通过 CHROME_PATH 环境变量指定');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForFile(dir, predicate, timeoutMs, label) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => !f.endsWith('.crdownload')) : [];
    const hit = files.find(predicate);
    if (hit) return path.join(dir, hit);
    await sleep(500);
  }
  throw new Error(`等待超时：${label}`);
}

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  userDataDir: path.join(ROOT, 'work', 'chrome-profile'),
  args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none'],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1200 });
  const client = await page.createCDPSession();
  await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: OUT, eventsEnabled: true });
  page.on('console', (msg) => msg.type() === 'error' && console.log('[console.error]', msg.text().slice(0, 300)));

  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 });
  await page.waitForSelector('.card-page', { timeout: 30000 });
  await sleep(1200);
  await page.screenshot({ path: path.join(SHOTS, 'preview.png'), fullPage: true });
  console.log('预览页截图 -> work/shots/preview.png');

  const clickButton = (text) =>
    page.evaluate((label) => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes(label));
      if (!btn) throw new Error(`找不到按钮：${label}`);
      btn.click();
    }, text);

  await clickButton('导出当前页图片');
  const single = await waitForFile(OUT, (f) => f.endsWith('.png'), 90000, '单页 PNG');
  console.log(`单页导出成功：${path.basename(single)}（${(fs.statSync(single).size / 1024).toFixed(0)} KB）`);

  if (FULL_RUN) {
    console.log('开始批量生成……');
    await clickButton('一键生成全部图片');
    const zipPath = await waitForFile(OUT, (f) => f.endsWith('.zip'), 20 * 60 * 1000, '批量 zip');
    console.log(`批量导出成功：${path.basename(zipPath)}（${(fs.statSync(zipPath).size / 1024 / 1024).toFixed(1)} MB）`);

    const { default: JSZip } = await import('jszip');
    const zip = await JSZip.loadAsync(fs.readFileSync(zipPath));
    const names = Object.keys(zip.files);
    console.log(`zip 内图片数量：${names.length}`);
    console.log(`前 3 张：${names.slice(0, 3).join(' | ')}`);
    fs.writeFileSync(path.join(SHOTS, 'zip-first.png'), await zip.file(names[0]).async('nodebuffer'));
    console.log('已解出第一张 -> work/shots/zip-first.png');
  }
} catch (err) {
  console.error('验证失败：', err.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
