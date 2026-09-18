/**
 * 生成六个年级的汉字数据文件（每个年级一个独立文件）。
 *
 * 输入：scripts/sources/curriculum.json（统编版语文 12 册生字表快照）
 *      scripts/sources/word-dict.txt.gz（组词候选词库快照）
 *      scripts/sources/words-overrides.json（人工校订的组词，可选）
 * 依赖：cnchar + cnchar-poly/order/radical/words
 * 输出：data/grade1.js ... data/grade6.js
 *
 * 每个汉字包含：拼音、笔划（笔顺形状 + 笔顺名称）、笔画数、组词、结构、部首。
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const cnchar = require('cnchar');
for (const plugin of ['cnchar-poly', 'cnchar-order', 'cnchar-radical', 'cnchar-words']) {
  cnchar.use(require(plugin));
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const SOURCE = path.join(__dirname, 'sources', 'curriculum.json');
const WORD_DICT = path.join(__dirname, 'sources', 'word-dict.txt.gz');
const OVERRIDES = path.join(__dirname, 'sources', 'words-overrides.json');
const OUT_DIR = path.join(ROOT, 'data');
const WORDS_PER_CHAR = 2;

const CN_RE = /[\u4e00-\u9fa5]/;

const source = JSON.parse(fs.readFileSync(SOURCE, 'utf8'));

/** 一至六年级全部生字，用于判断“常用字”，让组词更贴近小学课本。 */
const schoolChars = new Set();
for (const grade of source.grades) {
  for (const vol of grade.vols) {
    for (const lesson of vol.lessons) {
      for (const ch of lesson.chars) schoolChars.add(ch);
    }
  }
}

/** 汉字 -> 年级序号，数字越小越简单，用于给组词排序。 */
const charGrade = new Map();
source.grades.forEach((grade, gi) => {
  for (const vol of grade.vols) {
    for (const lesson of vol.lessons) {
      for (const ch of lesson.chars) {
        if (!charGrade.has(ch)) charGrade.set(ch, gi + 1);
      }
    }
  }
});

function gradeOf(ch) {
  return charGrade.get(ch) ?? 6;
}

/* ------------------------------------------------------------------ *
 * 组词：cnchar 词典（精选） + segmentit 词频词库（覆盖广），再打分排序
 * ------------------------------------------------------------------ */

/** 词语 -> 词频权重（越小越常用） */
const wordWeight = new Map();
if (fs.existsSync(WORD_DICT)) {
  const text = zlib.gunzipSync(fs.readFileSync(WORD_DICT)).toString('utf8');
  for (const line of text.split('\n')) {
    if (!line) continue;
    const [word, weight] = line.split(' ');
    wordWeight.set(word, Number(weight));
  }
}

/**
 * 词库权重里有 100~115 一大段是“默认值”（约 2 万条），并非真实词频，
 * 直接参与排序会让“汉方”压过“汉语”，所以统一折算成中性权重。
 */
const NEUTRAL_WEIGHT = 2500;
function normalizeWeight(weight) {
  if (weight === undefined) return 12000;
  if (weight >= 100 && weight <= 115) return NEUTRAL_WEIGHT;
  return weight;
}

/** 单字 -> 词频权重，用于衡量组词里其他字的常用程度 */
const charWeight = new Map();
for (const [word, weight] of wordWeight) {
  if (word.length === 1) charWeight.set(word, weight);
}

/** 词语 -> 该词包含哪些汉字，便于按字建索引 */
const wordsByChar = new Map();
for (const [word, weight] of wordWeight) {
  if (word.length === 1) continue;
  for (const ch of new Set(word)) {
    if (!wordsByChar.has(ch)) wordsByChar.set(ch, []);
    wordsByChar.get(ch).push([word, weight]);
  }
}

function isSimpleWord(word) {
  return [...word].every((c) => CN_RE.test(c) && schoolChars.has(c));
}

/**
 * 组词打分（分数越低越靠前）：
 *   - 词频权重越小越常用，是主要排序依据
 *   - cnchar 词典里收录的词略微加权（更像课本里的常用词）
 *   - 双字词优先；生字在词首的词优先（“哥哥”优于“二哥”）
 *   - 由低年级汉字组成的词略微优先
 */
function scoreWord(word, ch, { clean, weight }) {
  let score = normalizeWeight(weight) / 1000;
  if (word.length === 3) score += 0.9;
  // 课本里的组词通常是“生字开头”（如“汉语 / 汉字”），
  // 因此对 cnchar 精选词典里的词，位置权重给得更重。
  if (word.indexOf(ch) !== 0) score += clean ? 4 : 1.2;
  if (!clean) score += 0.4;
  // 叠词：只有称谓类（妈妈 / 哥哥 / 爷爷）才常见，其余（月月 / 飞飞）降权
  if (word === ch + ch && !KINSHIP.has(ch)) score += 3;
  // 虚词搭配（“一气 / 其二 / 一展”）和公文体搭配（“我厂 / 校办”）降权
  if ([...word].some((c) => c !== ch && FUNCTION_CHARS.has(c))) score += 1.5;
  if (NEWS_WORDS.some((w) => word.includes(w))) score += 6;
  // 组词里其他字越常用越好（避免“哥罗芳 / 艾森豪”这类生僻词）
  const others = [...new Set(word)].filter((c) => c !== ch);
  score += (others.reduce((sum, c) => sum + (charWeight.get(c) ?? 8000), 0) / 1000) * 0.6;
  const simpleBonus = [...new Set(word)].reduce((sum, c) => sum + (7 - gradeOf(c)), 0);
  score -= simpleBonus * 0.08;
  return score;
}

/** 允许叠词的称谓类汉字 */
const KINSHIP = new Set([...'爸爸妈妈哥姐弟妹爷奶叔姨舅姑婶婆娃公']);

/** 虚词：和它们组合的词语一般不适合作为小学生的组词 */
const FUNCTION_CHARS = new Set([...'之乎者也而其于以为并且则乃亦矣焉哉']);

/** 公文/新闻类词缀，尽量避免出现在组词里 */
const NEWS_WORDS = ['我厂', '我校', '本报', '本厂', '厂部', '外经', '战友', '亚非', '常委', '首钢', '三乱', '台独'];

function pickWords(ch) {
  const cleanList = (cnchar.words(ch) || []).filter((w) => w.length <= 3 && w.length >= 2);
  const clean = new Set(cleanList);

  // 第一梯队：cnchar 精选词典里、且由生字表汉字组成的词（最像课本组词）
  const cleanPool = cleanList.filter(isSimpleWord);
  const dictPool = (wordsByChar.get(ch) || []).filter(([word]) => word.length <= 3 && isSimpleWord(word));

  let pool = cleanPool.length >= 2 ? cleanPool.map((word) => ({ word, clean: true, weight: wordWeight.get(word) })) : [];
  if (pool.length < 2) {
    pool = dictPool.map(([word, weight]) => ({ word, clean: clean.has(word), weight }));
  }
  // 兜底：生字表汉字组不出词时，放宽到两个词典里的任意常用词
  if (pool.length < 2) {
    const extra = new Map();
    for (const [word, weight] of wordsByChar.get(ch) || []) if (word.length <= 3) extra.set(word, weight);
    for (const word of cleanList) if (!extra.has(word)) extra.set(word, wordWeight.get(word));
    pool = [...extra].map(([word, weight]) => ({ word, clean: clean.has(word), weight }));
  }

  return pool
    .map((item) => ({ ...item, score: scoreWord(item.word, ch, item) }))
    .sort((a, b) => a.score - b.score || a.word.localeCompare(b.word))
    .slice(0, WORDS_PER_CHAR)
    .map((item) => item.word);
}

/** 人工校订：words-overrides.json 里的词优先使用（用于修正机器排序的个别情况）。 */
const wordOverrides = fs.existsSync(OVERRIDES) ? JSON.parse(fs.readFileSync(OVERRIDES, 'utf8')) : {};

/** 人工校订主拼音：cnchar 多音字默认序不合课本读音时使用（如“头”取 tóu 而非轻声 tou）。 */
const PINYIN_OVERRIDES = { 头: 'tóu' };

/** 笔画名称可能是 “横撇|横钩”“点2” 这种写法，统一成规范名称 */
function normalizeStrokeName(name) {
  const first = name.includes('|') ? name.split('|')[0] : name;
  return first.replace(/\d+$/, '');
}

const stats = { missingRadical: [], missingWords: [], missingSpell: [], missingOrder: [] };

/**
 * cnchar 部首库里缺失的少量汉字，按《新华字典》补齐：部首 / 部首笔画 / 结构。
 */
const RADICAL_FALLBACK = {
  刀: ['刀', 2, '独体'],
  炮: ['火', 4, '左右'],
  币: ['巾', 3, '上下'],
  死: ['歹', 4, '左右'],
  刺: ['刂', 2, '左右'],
  仇: ['亻', 2, '左右'],
  剑: ['刂', 2, '左右'],
  枪: ['木', 4, '左右'],
  叉: ['又', 2, '独体'],
  毒: ['毋', 4, '上下'],
  弹: ['弓', 3, '左右'],
  爆: ['火', 4, '左右'],
  炸: ['火', 4, '左右'],
  棒: ['木', 4, '左右'],
  箭: ['竹', 6, '上下'],
  杀: ['木', 4, '上下'],
  棍: ['木', 4, '左右'],
};

function buildChar(ch, meta) {
  const spell = cnchar.spell(ch, 'low', 'tone', 'poly');
  const pinyinAll = String(spell)
    .replace(/^\(|\)$/g, '')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
  if (!pinyinAll.length) stats.missingSpell.push(ch);

  const radicalInfo = cnchar.radical(ch);
  const info = Array.isArray(radicalInfo) ? radicalInfo[0] : radicalInfo;
  const fallback = !info?.radical ? RADICAL_FALLBACK[ch] : null;
  if (!info?.radical && !fallback) stats.missingRadical.push(ch);

  let shapes = [];
  let names = [];
  try {
    shapes = (cnchar.stroke(ch, 'order', 'shape') || [])[0] || [];
    names = (cnchar.stroke(ch, 'order', 'name') || [])[0] || [];
  } catch {
    shapes = [];
    names = [];
  }
  if (!shapes.length) stats.missingOrder.push(ch);

  const strokeNames = names.map(normalizeStrokeName);
  const words = (wordOverrides[ch] ?? pickWords(ch)).slice(0, WORDS_PER_CHAR);
  if (!words.length) stats.missingWords.push(ch);

  return {
    char: ch,
    pinyin: PINYIN_OVERRIDES[ch] ?? pinyinAll[0] ?? '',
    pinyinAll,
    strokeCount: shapes.length || cnchar.stroke(ch) || 0,
    strokes: shapes,
    strokeNames: strokeNames.length ? strokeNames : shapes.map(normalizeStrokeName),
    radical: info?.radical || fallback?.[0] || '',
    radicalCount: info?.radicalCount || fallback?.[1] || 0,
    // 结构统一去掉“结构”二字（独体结构 -> 独体），与既有数据保持一致
    structure: (info?.struct || fallback?.[2] || '').replace(/结构$/, ''),
    words,
    volume: meta.volume,
    lesson: meta.lesson,
  };
}

const gradeLabels = ['一', '二', '三', '四', '五', '六'];
const header = (level, label, count) => `/**
 * ${label}年级汉字数据（共 ${count} 个生字）
 *
 * 生字表来源：统编版（人教版）小学语文一至六年级 12 册生字表
 *   https://github.com/baileexing/LowerSchoolChineseLearning
 * 属性数据来源：cnchar（拼音 / 笔顺 / 部首 / 结构 / 组词）
 *   https://github.com/theajack/cnchar
 *
 * 该文件由 \`npm run data:build\` 自动生成，请勿手工编辑。
 * 字段说明：pinyin 拼音、strokes 笔划（笔顺形状）、strokeNames 笔划名称、
 *          strokeCount 笔画数、words 组词、structure 结构、radical 部首。
 */
`;

fs.mkdirSync(OUT_DIR, { recursive: true });

const summary = [];

source.grades.forEach((grade, gi) => {
  const level = gi + 1;
  const seen = new Map();
  for (const vol of grade.vols) {
    for (const lesson of vol.lessons) {
      for (const ch of lesson.chars) {
        if (!seen.has(ch)) seen.set(ch, { volume: vol.label, lesson: lesson.name });
      }
    }
  }

  const chars = [...seen.entries()].map(([ch, meta]) => buildChar(ch, meta));
  const body = `const grade${level} = [
${chars.map((c) => `  ${JSON.stringify(c)},`).join('\n')}
];

export default grade${level};
`;
  fs.writeFileSync(path.join(OUT_DIR, `grade${level}.js`), header(level, gradeLabels[gi], chars.length) + body, 'utf8');

  const withWords = chars.filter((c) => c.words.length).length;
  summary.push({ level, label: grade.label, count: chars.length, withWords });
  console.log(
    `${grade.label}：${chars.length} 个生字，组词覆盖 ${withWords}/${chars.length}，` +
      `部首覆盖 ${chars.length - chars.filter((c) => !c.radical).length}/${chars.length}`,
  );
});

fs.writeFileSync(
  path.join(OUT_DIR, 'summary.json'),
  `${JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      source: source.source,
      totalChars: summary.reduce((s, g) => s + g.count, 0),
      grades: summary,
    },
    null,
    2,
  )}\n`,
  'utf8',
);

console.log('\n数据缺失统计：');
for (const [key, list] of Object.entries(stats)) {
  console.log(`  ${key}: ${list.length}${list.length ? ` -> ${list.slice(0, 30).join('')}` : ''}`);
}
console.log(`\n共 ${summary.reduce((s, g) => s + g.count, 0)} 个生字，已写入 ${path.relative(process.cwd(), OUT_DIR)}`);
