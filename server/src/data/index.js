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

/* ------------------------------------------------------------------ *
 * 写字表：data/write/×年级×册.json，结构 { 课名: [字, …] }
 * 与年级字表相互独立：按课编排，字属性（拼音 / 笔画数 / 组词）从字表索引补齐。
 * ------------------------------------------------------------------ */
const WRITE_DIR = path.join(DATA_DIR, 'write');
const WRITE_FILE_RE = /^([一二三四五六])年级([上下])册\.json$/;

/** 缓存：`${level}-${volume}` -> { level, volume, label, lessonCount, charCount, lessons } */
let writeTables = null;
/** 上次加载时各 JSON 文件的修改时间指纹，用于判断文件是否被改/增/删 */
let writeTablesStamp = null;

/** 列出 write 目录里的数据文件及修改时间（排序保证指纹稳定） */
function listWriteFiles() {
  if (!fs.existsSync(WRITE_DIR)) return [];
  return fs.readdirSync(WRITE_DIR)
    .filter((file) => WRITE_FILE_RE.test(file))
    .sort()
    .map((file) => ({ file, mtimeMs: fs.statSync(path.join(WRITE_DIR, file)).mtimeMs }));
}

/** 字表索引里挑该字的数据，优先同年级；没收录时保底只给字形（前端留空拼音 / 笔画） */
function pickCharForLevel(ch, level) {
  const items = charIndex.get(ch) ?? [];
  const hit = items.find((it) => it.level === level) ?? items[0];
  if (!hit) return { char: ch, pinyin: '', pinyinAll: [], strokeCount: 0, words: [] };
  const { level: _level, label: _label, ...rest } = hit;
  return rest;
}

/**
 * 写字表按需加载：每次请求先比对 write 目录的 mtime 指纹，变了才重读。
 * 这样直接改 data/write 下的 JSON（比如改课名）后刷新页面即可生效，
 * 不用重启服务；文件没动时一直走内存缓存，每次请求只多几次 stat。
 */
async function loadWriteTables() {
  const files = listWriteFiles();
  const stamp = files.map((f) => `${f.file}:${f.mtimeMs}`).join('|');
  if (writeTables && stamp === writeTablesStamp) return writeTables;

  await loadGrades(); // 依赖 charIndex 补齐字属性
  const next = new Map();
  for (const { file } of files) {
    const m = WRITE_FILE_RE.exec(file);
    const level = GRADE_LABELS.indexOf(`${m[1]}年级`) + 1;
    if (!level) continue;
    const volume = `${m[2]}册`;
    const label = `${m[1]}年级${volume}`;
    const raw = JSON.parse(fs.readFileSync(path.join(WRITE_DIR, file), 'utf8'));
    const lessons = Object.entries(raw)
      .map(([name, chars]) => ({
        name,
        chars: chars.map((ch) => pickCharForLevel(ch, level)),
      }))
      .filter((lesson) => lesson.chars.length);
    next.set(`${level}-${volume}`, {
      level,
      volume,
      label,
      lessonCount: lessons.length,
      charCount: lessons.reduce((sum, l) => sum + l.chars.length, 0),
      lessons,
    });
  }
  // 全部解析成功才替换缓存：JSON 写坏时本次请求报 500，旧缓存不受影响，下次请求自动重试
  writeTables = next;
  writeTablesStamp = stamp;
  return writeTables;
}

/** 写字表可用的年级册次列表（不含 lessons 明细，按年级、册次排序） */
export async function getWriteVolumes() {
  const map = await loadWriteTables();
  return [...map.values()]
    .sort((a, b) => a.level - b.level || a.volume.localeCompare(b.volume))
    .map(({ lessons, ...meta }) => meta);
}

/** 某一册的写字表：按课组织，每课的字带完整属性 */
export async function getWriteTable(level, volume) {
  const map = await loadWriteTables();
  return map.get(`${Number(level)}-${volume}`) ?? null;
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
