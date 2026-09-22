/**
 * 汉字数据访问层：负责加载一到六年级的数据文件并建立索引。
 * 每个年级的数据都放在独立的文件里（data/grade1.js ~ data/grade6.js）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', '..', 'data');

export const GRADE_LABELS = ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'];
export const MAX_GRADE = GRADE_LABELS.length;

const summaryPath = path.join(DATA_DIR, 'summary.json');
export const summary = fs.existsSync(summaryPath)
  ? JSON.parse(fs.readFileSync(summaryPath, 'utf8'))
  : { generatedAt: null, source: null, grades: [] };

/** 年级 -> { level, label, count, chars: [...] } */
const grades = new Map();

/** 汉字 -> [{ level, ...character }]，用于跨年级查询 */
const charIndex = new Map();

export async function loadGrades() {
  if (grades.size) return grades;
  for (let level = 1; level <= MAX_GRADE; level += 1) {
    const file = path.join(DATA_DIR, `grade${level}.js`);
    const mod = await import(`file://${file.replace(/\\/g, '/')}`);
    const chars = mod.default;
    const entry = {
      level,
      label: GRADE_LABELS[level - 1],
      count: chars.length,
      withWords: chars.filter((c) => c.words?.length).length,
      volumes: [...new Set(chars.map((c) => c.volume).filter(Boolean))],
      chars,
    };
    grades.set(level, entry);
    for (const item of chars) {
      if (!charIndex.has(item.char)) charIndex.set(item.char, []);
      charIndex.get(item.char).push({ level, label: entry.label, ...item });
    }
  }
  return grades;
}

export async function getGrades() {
  const map = await loadGrades();
  return [...map.values()].map(({ chars, ...rest }) => rest);
}

export async function getGrade(level) {
  const map = await loadGrades();
  return map.get(Number(level)) ?? null;
}

export async function findChar(ch) {
  await loadGrades();
  return charIndex.get(ch) ?? [];
}

/** 年级 -> { 字: [path, …] }，逐笔 SVG 路径（由 scripts/build-strokes.js 生成） */
const strokesCache = new Map();

/**
 * 某个年级的笔顺 SVG 路径；data/strokes/gradeN.json 不存在时返回 null，
 * 前端按字回退为文字笔画名称展示。
 */
export function getGradeStrokes(level) {
  const key = Number(level);
  if (strokesCache.has(key)) return strokesCache.get(key);
  const file = path.join(DATA_DIR, 'strokes', `grade${key}.json`);
  const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  strokesCache.set(key, data);
  return data;
}

export async function searchChars(keyword, limit = 60) {
  await loadGrades();
  const kw = String(keyword || '').trim();
  if (!kw) return [];
  const plainKw = toPlainPinyin(kw);
  const results = [];
  for (const items of charIndex.values()) {
    for (const item of items) {
      let rank = -1;
      if (item.char === kw) rank = 0;
      else if (item.pinyinAll.some((p) => toPlainPinyin(p).startsWith(plainKw))) rank = 1;
      else if (item.radical === kw) rank = 2;
      else if (item.words.some((w) => w.includes(kw))) rank = 3;
      if (rank >= 0) results.push({ rank, item });
    }
  }
  const seen = new Set();
  return results
    .sort((a, b) => a.rank - b.rank || a.item.level - b.item.level)
    .filter(({ item }) => {
      const key = `${item.level}-${item.char}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit)
    .map(({ item }) => item);
}

const PINYIN_TONES = {
  ā: 'a', á: 'a', ǎ: 'a', à: 'a',
  ē: 'e', é: 'e', ě: 'e', è: 'e',
  ī: 'i', í: 'i', ǐ: 'i', ì: 'i',
  ō: 'o', ó: 'o', ǒ: 'o', ò: 'o',
  ū: 'u', ú: 'u', ǔ: 'u', ù: 'u',
  ǖ: 'v', ǘ: 'v', ǚ: 'v', ǜ: 'v', ü: 'v',
  ń: 'n', ň: 'n', ǹ: 'n', ề: 'e', ế: 'e',
};

/** 去掉声调符号，方便用 “hao” 搜到 “hǎo” */
function toPlainPinyin(text) {
  return String(text)
    .toLowerCase()
    .replace(/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüńňǹ]/g, (c) => PINYIN_TONES[c] ?? c);
}

/** 导出当前年级的数据（JSON / CSV 文本） */
export function toCsv(chars) {
  const header = ['汉字', '拼音', '笔画数', '笔划（笔顺）', '部首', '部首笔画', '结构', '组词', '册', '课'];
  const rows = chars.map((c) => [
    c.char,
    c.pinyin,
    c.strokeCount,
    (c.strokeNames ?? []).join(' '),
    c.radical,
    c.radicalCount,
    c.structure,
    c.words.join(' '),
    c.volume ?? '',
    c.lesson ?? '',
  ]);
  return [header, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
}
