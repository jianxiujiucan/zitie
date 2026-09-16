/**
 * 抓取《统编版（人教版）小学语文》一至六年级 12 册生字表原始数据。
 *
 * 数据来源：https://github.com/baileexing/LowerSchoolChineseLearning
 * （仓库 index.html 内的 DATA 常量，按年级 / 册 / 课组织生字）
 *
 * 说明：抓取结果会落盘到 scripts/sources/curriculum.json，
 * 之后的 data:build 只依赖本地快照，可完全离线重复执行。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, 'sources');
const OUT_FILE = path.join(OUT_DIR, 'curriculum.json');

const REPO = 'baileexing/LowerSchoolChineseLearning';
const SOURCE_FILE = 'index.html';
const API = `https://api.github.com/repos/${REPO}/contents/${SOURCE_FILE}`;

function extractDataArray(html) {
  const marker = html.indexOf('const DATA=');
  if (marker < 0) throw new Error('未在源文件中找到 DATA 常量');
  const start = html.indexOf('[', marker);
  let depth = 0;
  for (let i = start; i < html.length; i += 1) {
    const ch = html[i];
    if (ch === '[') depth += 1;
    else if (ch === ']') {
      depth -= 1;
      if (depth === 0) {
        return JSON.parse(html.slice(start, i + 1));
      }
    }
  }
  throw new Error('DATA 常量解析失败');
}

async function main() {
  const res = await fetch(API, { headers: { 'User-Agent': 'hanzi-card-studio' } });
  if (!res.ok) throw new Error(`下载失败：HTTP ${res.status}`);
  const payload = await res.json();
  const html = Buffer.from(payload.content, 'base64').toString('utf8');
  const data = extractDataArray(html);

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(
    OUT_FILE,
    `${JSON.stringify({ source: `https://github.com/${REPO}`, fetchedAt: new Date().toISOString(), grades: data }, null, 2)}\n`,
    'utf8',
  );

  for (const grade of data) {
    const chars = grade.vols.flatMap((v) => v.lessons.flatMap((l) => l.chars));
    console.log(`${grade.label}: ${grade.vols.length} 册 / ${new Set(chars).size} 个生字`);
  }
  console.log(`已写入 ${path.relative(process.cwd(), OUT_FILE)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
