const BASE = import.meta.env.VITE_API_BASE ?? '';

async function request(path) {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.error || `请求失败：${res.status}`);
  }
  return res.json();
}

/** 年级列表（含每个年级的汉字数量） */
export const fetchGrades = () => request('/api/grades');

/** 某个年级的全部汉字数据 */
export const fetchGrade = (level) => request(`/api/grades/${level}`);

/** 某个年级的逐笔 SVG 路径数据（{ level, strokes: {字: [path…]} | null }） */
export const fetchGradeStrokes = (level) => request(`/api/grades/${level}/strokes`);

/** 导出地址（JSON / CSV） */
export const exportUrl = (level, format) => `${BASE}/api/grades/${level}/export?format=${format}`;

/** 写字表：可用的年级册次列表 */
export const fetchWriteVolumes = () => request('/api/write');

/** 某一册的写字表（按课组织，字带拼音 / 笔画数 / 组词） */
export const fetchWriteTable = (level, volume) =>
  request(`/api/write/${level}/${encodeURIComponent(volume)}`);
