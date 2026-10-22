<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from "vue";
import {
  exportUrl,
  fetchGrade,
  fetchGrades,
  fetchGradeStrokes,
} from "../api.js";
import CardPage from "../components/CardPage.vue";
import GenerateModal from "../components/GenerateModal.vue";
import PreviewModal from "../components/PreviewModal.vue";
import {
  canvasToBlob,
  captureElement,
  downloadBlob,
  exportAllPages,
  exportAllPagesAsPdf,
} from "../utils/export-images.js";

const props = defineProps({
  /** 页面标题（顶栏 h1） */
  pageTitle: { type: String, default: "小学汉字卡片生成器" },
  /** 页面副标题（顶栏说明文字） */
  pageSubtitle: { type: String, default: "" },
  /** 导出文件名中的业务名，如“生字”“写字表” */
  fileTag: { type: String, default: "生字" },
  /** 锁定版式（如 "v5"）；为空时显示版式下拉框，用户可自由切换 */
  fixedLayout: { type: String, default: "" },
});

/** 页面样式（版式）：perPage 每页字数跟随设计稿（版式2 每页 5 行、版式3 每页 6 行、版式5 每页 7 行） */
const LAYOUTS = [
  { key: "v1", label: "版式1（默认）", perPage: 3 },
  { key: "v2", label: "版式2", perPage: 5 },
  { key: "v3", label: "版式3", perPage: 6 },
];

/** 当前页面样式；页面锁定版式时直接使用锁定值 */
const layout = ref(props.fixedLayout || "v1");

/** 每页字数跟随版式 */
const charsPerPage = computed(
  () => LAYOUTS.find((l) => l.key === layout.value)?.perPage ?? 3
);

/** 册次：key 对应数据里的 volume 字段，short 用于下拉文案（一年级上 / 下） */
const VOLUMES = [
  { key: "上册", short: "上" },
  { key: "下册", short: "下" },
];

const grades = ref([]);
/** 下拉框选中项：`年级序号-册次`，如 "1-上册" */
const selection = ref("1-上册");
const grade = ref(null);

/** 下拉选项：每个年级拆成上 / 下两册，文案如“一年级上” */
const gradeOptions = computed(() =>
  grades.value.flatMap((g) =>
    VOLUMES.map((v) => ({
      value: `${g.level}-${v.key}`,
      text: `${g.label}${v.short}`,
    }))
  )
);
const strokeMap = ref(null);
const loading = ref(false);
const error = ref("");
const status = ref("");

const pageIndex = ref(0);
const pageRef = ref(null);

/** 切换版式后页码归零，避免超出新版式总页数 */
watch(layout, () => {
  pageIndex.value = 0;
});

/**
 * 批量生成的离屏渲染：每页渲染到移出视口的容器里截图，
 * 主预览区始终停在用户当前页，不跳页（用户对生成过程无感知）。
 */
const offscreenIndex = ref(0);
const offscreenRef = ref(null);

const options = reactive({
  gridStyle: "tian",
  scale: 2,
  format: "png",
});

/** 配色方案：切换 <html> 的 data-theme，对应 base.css 里的主题块；
 *  immediate 保证进入页面时主题与下拉框初值一致（不受上一页面残留影响） */
const theme = ref("default");
watch(
  theme,
  (v) => {
    document.documentElement.dataset.theme = v;
  },
  { immediate: true }
);

/** 汉字字体选项：family 为选中字体的首选字体名（空串表示直接用系统楷体） */
const FONT_OPTIONS = [
  { key: "tyz", family: '"田英章硬笔楷书简"', label: "田英章硬笔楷书简" },
  { key: "jxp", family: '"荆霄鹏楷书"', label: "荆霄鹏楷书" },
  { key: "fzgbk", family: '"方正楷体_GBK"', label: "方正楷体_GBK" },
  { key: "kaiti", family: "", label: "楷体" },
];

/** 汉字字体：在 <html> 上内联覆盖 --hz-font（优先级高于 base.css 的 :root），
 *  首选字体缺失时依次回退到系统楷体；
 *  immediate 保证进入页面时字体与下拉框初值一致（不受上一页面残留影响） */
const hzFont = ref("fzgbk");
watch(
  hzFont,
  (v) => {
    const o = FONT_OPTIONS.find((f) => f.key === v);
    const fallback =
      '"KaiTi", "STKaiti", "Kaiti SC", "楷体", "Kaiti TC", serif';
    document.documentElement.style.setProperty(
      "--hz-font",
      o?.family ? `${o.family}, ${fallback}` : fallback
    );
  },
  { immediate: true }
);

const generating = ref(false);
/** 当前批量任务类型：zip（打包图片）或 pdf（合成 PDF），决定导出函数与文案 */
const generateMode = ref("zip");
const progress = reactive({ done: 0, total: 0 });
let stopFlag = false;

const totalPages = computed(() =>
  Math.max(1, Math.ceil((grade.value?.chars.length ?? 0) / charsPerPage.value))
);
const pageNumber = computed(() => pageIndex.value + 1);
const pageItems = computed(() => {
  const chars = grade.value?.chars ?? [];
  const start = pageIndex.value * charsPerPage.value;
  // 最后一页不足一页时不补空行，空格子不渲染
  return chars.slice(start, start + charsPerPage.value);
});
/** 离屏容器当前渲染的页（跟随 offscreenIndex） */
const offscreenItems = computed(() => {
  const chars = grade.value?.chars ?? [];
  const start = offscreenIndex.value * charsPerPage.value;
  return chars.slice(start, start + charsPerPage.value);
});

async function loadGrades() {
  const data = await fetchGrades();
  grades.value = data.grades;
}

async function loadGrade(nextSelection = selection.value) {
  const [nextLevel, volume] = nextSelection.split("-");
  loading.value = true;
  error.value = "";
  status.value = "";
  try {
    // 笔顺 SVG 数据与汉字数据并行加载；strokes 为 null 时前端按字回退文字笔画名称
    const [gradeData, strokesData] = await Promise.all([
      fetchGrade(Number(nextLevel)),
      fetchGradeStrokes(Number(nextLevel)),
    ]);
    // 接口返回整年级数据，前端按册次过滤；label 带上册次供标题与导出文件名使用
    const chars = gradeData.chars.filter((c) => c.volume === volume);
    grade.value = {
      ...gradeData,
      label: `${gradeData.label}${volume}`,
      count: chars.length,
      chars,
    };
    strokeMap.value = strokesData.strokes ?? null;
    selection.value = nextSelection;
    pageIndex.value = 0;
    progress.done = 0;
    progress.total = 0;
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

function goToPage(index) {
  const target = Math.min(Math.max(index, 0), totalPages.value - 1);
  pageIndex.value = target;
}

/** 离屏容器切到第 index 页并等 Vue 渲染完成 */
function goToOffscreenPage(index) {
  offscreenIndex.value = index;
  return nextTick();
}

async function startGenerate(mode = "zip") {
  if (!grade.value || generating.value) return;
  generating.value = true;
  generateMode.value = mode;
  stopFlag = false;
  error.value = "";
  progress.done = 0;
  progress.total = totalPages.value;
  status.value = "";
  offscreenIndex.value = 0;

  // 等离屏容器挂载完成再开始逐页截图
  await nextTick();

  try {
    const exportFn = mode === "pdf" ? exportAllPagesAsPdf : exportAllPages;
    const { blob, count } = await exportFn({
      totalPages: totalPages.value,
      getPageElement: () => offscreenRef.value,
      goToPage: goToOffscreenPage,
      shouldStop: () => stopFlag,
      scale: options.scale,
      format: options.format,
      fileBaseName: `${grade.value.label}${props.fileTag}`,
      onProgress: (done, total) => {
        progress.done = done;
        progress.total = total;
      },
    });

    if (blob) {
      const filename =
        mode === "pdf"
          ? `${grade.value.label}${props.fileTag}_共${count}页.pdf`
          : `${grade.value.label}${props.fileTag}_共${count}张.zip`;
      downloadBlob(blob, filename);
      status.value = stopFlag
        ? `已取消，已将 ${count} 页${
            mode === "pdf" ? "合成 PDF" : "打包为 zip"
          }下载。`
        : `完成！共生成 ${count} 页，${
            mode === "pdf" ? "已合成 PDF" : "已打包为 zip"
          }开始下载。`;
    } else {
      status.value = "已取消，未生成图片。";
    }
  } catch (err) {
    error.value = `生成失败：${err.message}`;
  } finally {
    generating.value = false;
  }
}

function cancelGenerate() {
  stopFlag = true;
  status.value = "正在停止……";
}

async function downloadCurrentPage() {
  if (!pageRef.value || !grade.value) return;
  status.value = "正在导出当前页图片……";
  try {
    const canvas = await captureElement(pageRef.value, options.scale);
    const blob = await canvasToBlob(canvas, options.format);
    const ext = options.format === "jpg" ? "jpg" : "png";
    downloadBlob(
      blob,
      `${grade.value.label}${props.fileTag}_第${String(
        pageNumber.value
      ).padStart(3, "0")}张.${ext}`
    );
    status.value = `已导出第 ${pageNumber.value} 张图片。`;
  } catch (err) {
    error.value = `导出失败：${err.message}`;
    status.value = "";
  }
}

/** 预览当前页：先打开 A4 弹窗（显示「正在生成」），截图完成后填入图片 */
const showPreview = ref(false);
const previewUrl = ref("");

async function previewCurrentPage() {
  if (!pageRef.value || !grade.value) return;
  showPreview.value = true;
  try {
    const canvas = await captureElement(pageRef.value, options.scale);
    const blob = await canvasToBlob(canvas, "png");
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
    previewUrl.value = URL.createObjectURL(blob);
  } catch (err) {
    showPreview.value = false;
    error.value = `预览失败：${err.message}`;
  }
}

/** 关闭预览并释放截图占用的内存 */
function closePreview() {
  showPreview.value = false;
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value);
    previewUrl.value = "";
  }
}

function openExport(format) {
  if (!grade.value) return;
  window.open(exportUrl(grade.value.level, format), "_blank");
}

onMounted(async () => {
  try {
    await loadGrades();
    await loadGrade();
  } catch (err) {
    error.value = `无法连接 Node.js 服务：${err.message}`;
  }
});
</script>

<template>
  <div class="app">
    <section class="panel">
      <div class="controls">
        <label class="field">
          <span class="field-label">选择年级</span>
          <select
            :value="selection"
            :disabled="generating"
            @change="loadGrade($event.target.value)"
          >
            <option v-for="o in gradeOptions" :key="o.value" :value="o.value">
              {{ o.text }}
            </option>
          </select>
        </label>

        <label v-if="!fixedLayout" class="field">
          <span class="field-label">页面样式</span>
          <select v-model="layout" :disabled="generating">
            <option v-for="l in LAYOUTS" :key="l.key" :value="l.key">
              {{ l.label }}
            </option>
          </select>
        </label>

        <label class="field">
          <span class="field-label">格子样式</span>
          <select v-model="options.gridStyle" :disabled="generating">
            <option value="mi">米字格</option>
            <option value="tian">田字格</option>
            <option value="none">无格</option>
          </select>
        </label>

        <label class="field">
          <span class="field-label">清晰度</span>
          <select v-model.number="options.scale" :disabled="generating">
            <option :value="2">标准（2 倍）</option>
            <option :value="3">高清（3 倍）</option>
          </select>
        </label>

        <label class="field">
          <span class="field-label">图片格式</span>
          <select v-model="options.format" :disabled="generating">
            <option value="png">PNG（清晰）</option>
            <option value="jpg">JPG（体积小）</option>
          </select>
        </label>

        <label class="field">
          <span class="field-label">配色方案</span>
          <select v-model="theme" :disabled="generating">
            <option value="default">清新绿（默认）</option>
            <option value="blue">静谧蓝</option>
            <option value="orange">暖阳橙</option>
            <option value="purple">淡雅紫</option>
          </select>
        </label>

        <label class="field">
          <span class="field-label">汉字字体</span>
          <select v-model="hzFont" :disabled="generating">
            <option v-for="f in FONT_OPTIONS" :key="f.key" :value="f.key">
              {{ f.label }}
            </option>
          </select>
        </label>

        <div class="field actions">
          <span class="field-label">操作</span>
          <div class="action-row">
            <button
              class="btn primary"
              :disabled="generating || !grade"
              @click="startGenerate('zip')"
            >
              {{ generating ? "生成中…" : "一键生成全部图片" }}
            </button>
            <button
              class="btn primary"
              :disabled="generating || !grade"
              @click="startGenerate('pdf')"
            >
              {{ generating ? "生成中…" : "一键生成 PDF" }}
            </button>
            <button
              class="btn"
              :disabled="generating"
              @click="downloadCurrentPage"
            >
              导出当前页图片
            </button>
            <button
              class="btn"
              :disabled="generating"
              @click="previewCurrentPage"
            >
              预览当前页
            </button>
            <button
              class="btn ghost"
              :disabled="generating"
              @click="openExport('json')"
            >
              导出数据 JSON
            </button>
            <button
              class="btn ghost"
              :disabled="generating"
              @click="openExport('csv')"
            >
              导出数据 CSV
            </button>
          </div>
        </div>
      </div>

      <div class="status-area">
        <p class="status-text">
          <template v-if="status">{{ status }}</template>
          <template v-else-if="grade">
            {{ grade.label }}共 {{ grade.count }} 个生字，每页
            {{ charsPerPage }} 个，共 {{ totalPages }} 张图片。
          </template>
          <template v-else>正在加载数据……</template>
        </p>
        <p v-if="error" class="status-text error">{{ error }}</p>
      </div>
      <div class="brand-side">
        <a class="back-link" href="#/">← 返回菜单</a>
        <span class="version-tag">v1.0</span>
      </div>
    </section>
    <div class="main-container">
      <header class="topbar">
        <!-- <div class="brand">
          <h1>{{ pageTitle }}</h1>
          <p>{{ pageSubtitle }}</p>
        </div> -->
      </header>
      <main class="preview">
        <div v-if="loading" class="loading">正在加载汉字数据……</div>
        <div v-else ref="pageRef" class="page-shell">
          <CardPage
            :grade-label="grade?.label ?? ''"
            :page-number="pageNumber"
            :total-pages="totalPages"
            :items="pageItems"
            :grid-style="options.gridStyle"
            :total-chars="grade?.chars.length ?? 0"
            :stroke-map="strokeMap"
            :layout="layout"
          />
        </div>
      </main>

      <nav class="pager">
        <button
          class="btn"
          :disabled="pageNumber <= 1 || generating"
          @click="goToPage(pageIndex - 1)"
        >
          ← 上一页
        </button>
        <div class="pager-info">
          <select
            class="pager-select"
            :value="pageIndex"
            :disabled="generating"
            @change="goToPage(Number($event.target.value))"
          >
            <option v-for="n in totalPages" :key="n" :value="n - 1">
              第 {{ n }} 页
            </option>
          </select>
          <span class="page-total">共 {{ totalPages }} 页</span>
        </div>
        <button
          class="btn"
          :disabled="pageNumber >= totalPages || generating"
          @click="goToPage(pageIndex + 1)"
        >
          下一页 →
        </button>
      </nav>

      <footer class="foot">
        <p>
          生字表来源：统编版（人教版）小学语文 12 册；属性数据来源：cnchar
          汉字库。 点击“一键生成全部图片”会按页依次截图，最后打包成一个 zip
          下载；点击“一键生成 PDF”则把各页合成一个 PDF 下载（每页一张卡片）。
        </p>
      </footer>
    </div>

    <!-- 批量生成的离屏渲染容器：移出视口，主预览区不跳页 -->
    <div
      v-if="generating"
      ref="offscreenRef"
      class="offscreen-shell"
      aria-hidden="true"
    >
      <CardPage
        :grade-label="grade?.label ?? ''"
        :page-number="offscreenIndex + 1"
        :total-pages="totalPages"
        :items="offscreenItems"
        :grid-style="options.gridStyle"
        :total-chars="grade?.chars.length ?? 0"
        :stroke-map="strokeMap"
        :layout="layout"
      />
    </div>

    <!-- 生成进度弹窗（环形进度条） -->
    <GenerateModal
      v-if="generating"
      :title="generateMode === 'pdf' ? '正在生成 PDF' : '正在生成图片'"
      :done="progress.done"
      :total="progress.total"
      @cancel="cancelGenerate"
    />

    <!-- 当前页 A4 预览弹窗 -->
    <PreviewModal
      v-if="showPreview"
      :image-url="previewUrl"
      @close="closePreview"
    />
  </div>
</template>

<style scoped>
.topbar {
  width: 100%;
  max-width: 1140px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.brand h1 {
  margin: 0;
  font-size: 26px;
  letter-spacing: 0.04em;
  color: #2b2925;
}

.brand p {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--ink-soft);
}

.brand-side {
  display: flex;
  align-items: center;
  gap: 12px;
}

.back-link {
  padding: 6px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  font-size: 13px;
  color: var(--ink-soft);
  text-decoration: none;
  transition: all 0.15s ease;
}

.back-link:hover {
  border-color: var(--cb-trace);
  background: var(--cb-hover);
  color: var(--ink);
}

.version-tag {
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--brand-soft);
  color: var(--brand);
  font-size: 12px;
}

.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 18px;
  align-items: flex-end;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 12px;
  color: #fff;
}

.field select {
  min-width: 160px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  font-size: 14px;
  font-family: inherit;
  color: var(--ink);
}

.field.actions {
  flex: 1 1 420px;
}

.action-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.btn {
  padding: 9px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  font-size: 14px;
  color: var(--ink);
  transition: all 0.15s ease;
}

.btn:hover:not(:disabled) {
  border-color: var(--cb-trace);
  background: var(--cb-hover);
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn.primary {
  border-color: #fff;
  background: var(--brand);
  color: #fff;
  font-weight: 600;
}

.btn.primary:hover:not(:disabled) {
  background: var(--brand-strong);
}

.btn.danger {
  border-color: #e0b9a8;
  background: #fdf3ee;
  color: var(--warn);
}

.btn.ghost {
  color: var(--ink-soft);
}

.status-area {
  margin-top: 14px;
}

/* 离屏渲染容器：移出视口但保持完整布局，供 html2canvas 截图 */
.offscreen-shell {
  position: fixed;
  top: 0;
  left: -10000px;
  pointer-events: none;
}

.status-text {
  margin: 8px 0 0;
  font-size: 13px;
  color: var(--ink-soft);
}

.status-text.error {
  color: var(--warn);
}

.preview {
  width: 100%;
  display: flex;
  justify-content: center;
  overflow-x: auto;
  padding: 4px 0 8px;
}

.page-shell {
  flex: 0 0 auto;
}

.loading {
  padding: 60px 0;
  color: var(--ink-soft);
}

.foot {
  max-width: 1140px;
  font-size: 12px;
  line-height: 1.7;
  color: #9c9384;
}

.foot p {
  margin: 0;
}

@media (max-width: 1140px) {
  .preview {
    justify-content: center;
  }
}
</style>
