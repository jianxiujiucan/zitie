/**
 * 从 segmentit（MIT）的中文分词词典中提取“词语 + 词频权重”，
 * 生成组词候选词库快照 scripts/sources/word-dict.txt.gz。
 *
 * 词典条目格式：词|类型标记|权重，权重越小表示越常用。
 * 这里做了三步清洗：
 *   1. 只保留 2~4 字的词语；
 *   2. 丢掉权重为 0 的冷僻词，以及类型为 0x0080（人名）的词，避免出现
 *      “杨立青 / 许晴”这类不适合小学生的组词；
 *   3. 丢掉权重过大（超过 MAX_WEIGHT）的极冷僻词。
 *
 * 组词时 build-data.js 会再结合 cnchar 的词典与本项目生字表做二次筛选。
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, 'sources');
const OUT_FILE = path.join(OUT_DIR, 'word-dict.txt.gz');

const MAX_WEIGHT = 40000;
const PERSON_FLAG = '0x0080';

function dictSourceFile() {
  const pkg = require.resolve('segmentit/package.json');
  const dist = path.join(path.dirname(pkg), 'dist', 'cjs', 'segmentit.js');
  const umd = path.join(path.dirname(pkg), 'dist', 'umd', 'segmentit.js');
  if (fs.existsSync(dist)) return dist;
  if (fs.existsSync(umd)) return umd;
  throw new Error('未找到 segmentit 词典文件，请先执行 npm install');
}

function main() {
  const file = dictSourceFile();
  const text = fs.readFileSync(file, 'utf8');
  const entryRe = /([\u4e00-\u9fa5]{1,10})\|(0x[0-9a-fA-F]+)\|(\d+)/g;

  const best = new Map();
  for (const m of text.matchAll(entryRe)) {
    const word = m[1];
    const flag = m[2].toLowerCase();
    const weight = Number(m[3]);
    if (weight <= 0 || weight > MAX_WEIGHT) continue;
    if (flag === PERSON_FLAG) continue;
    if (word.length < 2 || word.length > 4) continue;
    const prev = best.get(word);
    if (prev === undefined || weight < prev) best.set(word, weight);
  }

  const lines = [...best.entries()]
    .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
    .map(([word, weight]) => `${word} ${weight}`);

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, zlib.gzipSync(Buffer.from(`${lines.join('\n')}\n`, 'utf8'), { level: 9 }));
  console.log(`词典来源：${path.relative(process.cwd(), file)}`);
  console.log(`保留词语 ${lines.length} 条，写入 ${path.relative(process.cwd(), OUT_FILE)}（${(fs.statSync(OUT_FILE).size / 1024).toFixed(0)} KB）`);
}

main();
