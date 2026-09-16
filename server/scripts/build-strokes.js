/**
 * 抽取六个年级汉字的逐笔 SVG 路径数据，供卡片“一笔一画”笔顺图使用。
 *
 * 输入：data/grade1.js ... data/grade6.js（字表，含 cnchar 的笔画数）
 *      node_modules/hanzi-writer-data/<字>.json（MakeMeAHanzi 逐笔矢量数据，ARPHICPL 许可）
 * 输出：data/strokes/grade1.json ... grade6.json，格式 { "好": ["M…", …] }
 *
 * 处理要点：
 * - 只保留 strokes 数组（丢弃 medians，静态笔顺图用不到，体积减半）；
 * - hanzi-writer 坐标系 y 轴向上，标准渲染需要 scale(1,-1) translate(0,-900)；
 *   这里直接把 y' = 900 - y 烘焙进 path，前端零 transform（html2canvas 对 SVG transform 支持不稳）；
 * - 校验 hanzi-writer 笔画数与 cnchar strokeCount 是否一致，不一致/缺数据印成报告，
 *   前端对这些字回退为文字笔画名称展示。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
// npm workspaces 会把依赖提升到根 node_modules，用 require.resolve 定位包的真实位置
const HWD_DIR = path.dirname(require.resolve('hanzi-writer-data/package.json'));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const OUT_DIR = path.join(DATA_DIR, 'strokes');

/** 各 path 命令的坐标对个数（本数据只出现绝对 M/L/Q/C/Z，已在全量数据上核实） */
const CMD_PAIRS = { M: 1, L: 1, Q: 2, C: 3 };
const TOKEN_RE = /[MLQCZmlqczsthvva]|-?\d+(?:\.\d+)?/g;

/** 把 path 里所有 y 坐标重写为 900 - y（y 轴翻转烘焙），遇到非预期命令直接报错 */
function flipPathY(d, char) {
  const tokens = d.match(TOKEN_RE) ?? [];
  const out = [];
  let i = 0;
  let cmd = null;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (/[a-zA-Z]/.test(tok)) {
      cmd = tok;
      out.push(tok);
      i += 1;
      if (cmd === 'Z') continue;
      if (!(cmd in CMD_PAIRS)) {
        throw new Error(`字「${char}」的 path 含未处理命令 ${cmd}：${d.slice(0, 60)}…`);
      }
      continue;
    }
    if (!cmd || !(cmd in CMD_PAIRS)) {
      throw new Error(`字「${char}」的 path 缺少命令或含相对命令：${d.slice(0, 60)}…`);
    }
    for (let p = 0; p < CMD_PAIRS[cmd]; p += 1) {
      const x = Number(tokens[i]);
      const y = Number(tokens[i + 1]);
      if (Number.isNaN(x) || Number.isNaN(y)) {
        throw new Error(`字「${char}」的 path 坐标解析失败：${d.slice(0, 60)}…`);
      }
      out.push(String(x), String(900 - y));
      i += 2;
    }
  }
  return out.join(' ');
}

async function loadGradeChars(level) {
  const file = path.join(DATA_DIR, `grade${level}.js`);
  const mod = await import(`file://${file.replace(/\\/g, '/')}`);
  return mod.default;
}

const missing = []; // hanzi-writer-data 缺字
const mismatched = []; // 笔画数与 cnchar 不一致
let total = 0;

fs.mkdirSync(OUT_DIR, { recursive: true });

for (let level = 1; level <= 6; level += 1) {
  const chars = await loadGradeChars(level);
  const strokes = {};
  for (const item of chars) {
    total += 1;
    const file = path.join(HWD_DIR, `${item.char}.json`);
    if (!fs.existsSync(file)) {
      missing.push(item.char);
      continue;
    }
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(data.strokes)) {
      missing.push(item.char);
      continue;
    }
    if (data.strokes.length !== item.strokeCount) {
      mismatched.push(`${item.char}（cnchar ${item.strokeCount} 画 / hanzi-writer ${data.strokes.length} 画）`);
    }
    // 无论笔画数是否一致都写出，前端按字校验后决定用图还是回退文字
    strokes[item.char] = data.strokes.map((d) => flipPathY(d, item.char));
  }
  const outFile = path.join(OUT_DIR, `grade${level}.json`);
  fs.writeFileSync(outFile, JSON.stringify(strokes));
  const sizeKb = Math.round(fs.statSync(outFile).size / 1024);
  console.log(`grade${level}.json：${chars.length} 字，${sizeKb} KB`);
}

console.log(`\n共处理 ${total} 字。`);
if (missing.length) console.log(`⚠ hanzi-writer-data 缺数据 ${missing.length} 字：${missing.join(' ')}`);
if (mismatched.length) console.log(`⚠ 笔画数不一致 ${mismatched.length} 字（前端将回退文字显示）：\n  ${mismatched.join('、')}`);
if (!missing.length && !mismatched.length) console.log('无缺字、无笔画数不一致。');
