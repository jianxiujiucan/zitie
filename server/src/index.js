/**
 * 汉字卡片生成器 —— Node.js 服务端
 *
 * 提供一到六年级汉字数据的 HTTP 接口，并在生产模式下托管前端打包产物。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { findChar, getGrade, getGrades, getGradeStrokes, getWriteTable, getWriteVolumes, GRADE_LABELS, searchChars, summary, toCsv } from './data/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
/**
 * 接口端口默认 8001。
 * 注意端口回退撞车问题：前端 Vite（8000）被占用时会自动往后找（8001、8002…），
 * 可能正好抢到本端口，导致 `npm run dev` 里 Node 服务启动失败
 * （早期 5173/5174 也是这样撞的）。真撞上用 PORT 环境变量给接口换个端口即可。
 */
const PORT = Number(process.env.PORT || 8001);
const WEB_DIST = path.join(__dirname, '..', '..', 'web', 'dist');

const app = express();
app.use(cors());
app.use(express.json());

/** 包装异步路由，统一把异常交给错误中间件（避免未捕获的 Promise 直接把进程带崩） */
const route = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'hanzi-card-studio', grades: GRADE_LABELS.length });
});

/** 年级列表（含字数统计） */
app.get('/api/grades', route(async (req, res) => {
  const grades = await getGrades();
  res.json({ generatedAt: summary.generatedAt, source: summary.source, grades });
}));

/** 某个年级的全部汉字 */
app.get('/api/grades/:level', route(async (req, res) => {
  const grade = await getGrade(req.params.level);
  if (!grade) return res.status(404).json({ error: '年级不存在，可选值：1-6' });
  const { chars, ...meta } = grade;
  return res.json({ ...meta, chars });
}));

/** 某个年级的逐笔 SVG 路径（{ 字: [path, …] }），未生成数据时 strokes 为 null */
app.get('/api/grades/:level/strokes', route(async (req, res) => {
  const grade = await getGrade(req.params.level);
  if (!grade) return res.status(404).json({ error: '年级不存在，可选值：1-6' });
  return res.json({ level: grade.level, strokes: getGradeStrokes(grade.level) });
}));

/** 查询单个汉字（跨年级） */
app.get('/api/chars/:char', route(async (req, res) => {
  const items = await findChar(req.params.char);
  if (!items.length) return res.status(404).json({ error: '未收录该汉字' });
  return res.json({ char: req.params.char, items });
}));

/** 写字表：可用的年级册次列表（data/write 下有哪些 JSON 文件就有哪些册） */
app.get('/api/write', route(async (req, res) => {
  res.json({ volumes: await getWriteVolumes() });
}));

/** 某一册的写字表：按课组织（{ label, lessons: [{ name, chars: [...] }] }） */
app.get('/api/write/:level/:volume', route(async (req, res) => {
  const table = await getWriteTable(req.params.level, req.params.volume);
  if (!table) return res.status(404).json({ error: '写字表不存在，请确认 data/write 下有对应文件' });
  return res.json(table);
}));

/** 搜索：支持汉字、拼音前缀、组词、部首 */
app.get('/api/search', route(async (req, res) => {
  const results = await searchChars(req.query.q, Number(req.query.limit) || 60);
  res.json({ q: req.query.q ?? '', count: results.length, results });
}));

/** 导出整个年级的数据文件（JSON / CSV） */
app.get('/api/grades/:level/export', route(async (req, res) => {
  const grade = await getGrade(req.params.level);
  if (!grade) return res.status(404).json({ error: '年级不存在，可选值：1-6' });
  const format = String(req.query.format || 'json').toLowerCase();
  const base = `grade${grade.level}-${grade.label}汉字表`;
  if (format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(base)}.csv"`);
    return res.send(`\ufeff${toCsv(grade.chars)}`);
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(base)}.json"`);
  return res.send(JSON.stringify({ ...grade }, null, 2));
}));

// 生产模式下托管前端静态资源（npm run build 之后可直接 npm start 访问）
if (fs.existsSync(WEB_DIST)) {
  app.use(express.static(WEB_DIST));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(WEB_DIST, 'index.html')));
}

app.use((req, res) => res.status(404).json({ error: '接口不存在', path: req.path }));

app.use((err, req, res, next) => {
  console.error('[api error]', err);
  res.status(500).json({ error: '服务器内部错误', message: err.message });
});

const server = app.listen(PORT, () => {
  console.log(`汉字数据服务已启动： http://localhost:${PORT}`);
  console.log(`接口示例： http://localhost:${PORT}/api/grades/1`);
  if (fs.existsSync(WEB_DIST)) console.log(`前端页面： http://localhost:${PORT}/`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n[启动失败] 端口 ${PORT} 已被占用，服务无法启动。`);
    console.error('常见原因：已经有一个实例在运行，或者该端口被其它程序占用。\n');
    console.error('解决办法（任选其一）：');
    console.error(`  1) 关掉占用端口的进程：netstat -ano | findstr :${PORT}   然后 taskkill /PID <PID> /F`);
    console.error(`  2) 换端口启动（前端代理也要跟着改）：`);
    console.error(`     PowerShell:  $env:PORT=${PORT + 1}; $env:API_PORT=${PORT + 1}; npm run dev`);
    console.error(`     CMD:         set PORT=${PORT + 1} && set API_PORT=${PORT + 1} && npm run dev`);
    process.exit(1);
  }
  throw err;
});
