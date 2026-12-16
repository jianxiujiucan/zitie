<script setup>
/**
 * 写字表页：与字帖页相互独立的实现。
 *
 * 数据来源：server data/write/×年级×册.json（{ 课名: [字, …] }），
 * 服务端把每课的字补齐拼音 / 笔画数 / 组词后经 /api/write 返回。
 *
 * 渲染模式（与字帖的整册均分不同）：
 * - 按课分页：每课从新的一页开始，课名作为页标题（替换“一年级上册”字样）；
 * - 每页最多 8 个字（版式5），一课超过 8 字时拆成多页；
 * - 一页不足 8 字时下面留空，不补空行。
 */
import { computed, nextTick, onMounted, reactive, ref, watch } from "vue";
import { fetchWriteTable, fetchWriteVolumes } from "../api.js";
import CardPage from "../components/CardPage.vue";
import AppSelect from "../components/AppSelect.vue";
import WriteTableHead from "../components/WriteTableHead.vue";
import GenerateModal from "../components/GenerateModal.vue";
import PreviewModal from "../components/PreviewModal.vue";
import {
  GRID_STYLE_OPTIONS,
  IMAGE_FORMAT_OPTIONS,
  SCALE_OPTIONS,
  THEME_OPTIONS,
} from "../utils/control-options.js";
import {
  canvasToBlob,
  captureElement,
  downloadBlob,
  exportAllPages,
  exportAllPagesAsPdf,
} from "../utils/export-images.js";

/** 每页字数：版式5 每页 8 行 */
const CHARS_PER_PAGE = 8;
/** 导出文件名中的业务名 */
const FILE_TAG = "写字表";

const volumes = ref([]);
/** 下拉框选中项：`年级序号-册次`，如 "1-上册" */
const selection = ref("");
const table = ref(null);

const loading = ref(false);
const error = ref("");
const status = ref("");

const pageIndex = ref(0);
const pageRef = ref(null);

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
  { key: "jxp", family: '"荆霄鹏楷书"', label: "荆霄鹏楷书（默认）" },
  { key: "fzgbk", family: '"方正楷体_GBK"', label: "方正楷体_GBK" },
  { key: "kaiti", family: "", label: "楷体" },
];

/** 汉字字体：在 <html> 上内联覆盖 --hz-font（优先级高于 base.css 的 :root），
 *  首选字体缺失时依次回退到系统楷体；
 *  immediate 保证进入页面时字体与下拉框初值一致（不受上一页面残留影响） */
const hzFont = ref("kaiti");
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

/** 年级册次下拉选项：只列出 data/write 里有文件的册次 */
const volumeOptions = computed(() =>
  volumes.value.map((v) => ({
    value: `${v.level}-${v.volume}`,
    text: v.label.replace("册", ""),
  }))
);

/**
 * 按课摊平成页：每课从新页开始，每页最多 CHARS_PER_PAGE 字；
 * 一课 N 字 → ceil(N/8) 页。每页不足 8 字时用空白占位行补满
 * （只画格子不显示文字），保证每页版式高度一致。
 */
const pages = computed(() => {
  const out = [];
  for (const lesson of table.value?.lessons ?? []) {
    for (let i = 0; i < lesson.chars.length; i += CHARS_PER_PAGE) {
      const slice = lesson.chars.slice(i, i + CHARS_PER_PAGE);
      out.push({
        title: lesson.name,
        items: [
          ...slice,
          ...Array.from({ length: CHARS_PER_PAGE - slice.length }, () =>
            makeBlankChar()
          ),
        ],
      });
    }
  }
  return out;
});

/** 空白占位行：PinyinChart 收到空字对象时只渲染格子、不渲染文字 */
function makeBlankChar() {
  return { char: "", pinyin: "", pinyinAll: [], strokeCount: 0, words: [] };
}

const totalPages = computed(() => Math.max(1, pages.value.length));
const pageNumber = computed(() => pageIndex.value + 1);
const currentPage = computed(() => pages.value[pageIndex.value] ?? null);
const offscreenPage = computed(() => pages.value[offscreenIndex.value] ?? null);

async function loadVolumes() {
  const data = await fetchWriteVolumes();
  volumes.value = data.volumes;
  if (data.volumes.length) {
    selection.value = `${data.volumes[0].level}-${data.volumes[0].volume}`;
  } else {
    error.value = "没有找到写字表数据（server data/write 目录为空）。";
  }
}

async function loadTable(nextSelection = selection.value) {
  const [level, volume] = nextSelection.split("-");
  loading.value = true;
  error.value = "";
  status.value = "";
  try {
    table.value = await fetchWriteTable(Number(level), volume);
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
  if (!table.value || generating.value) return;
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
      fileBaseName: `${table.value.label}${FILE_TAG}`,
      onProgress: (done, total) => {
        progress.done = done;
        progress.total = total;
      },
    });

    if (blob) {
      const filename =
        mode === "pdf"
          ? `${table.value.label}${FILE_TAG}_共${count}页.pdf`
          : `${table.value.label}${FILE_TAG}_共${count}张.zip`;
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
  if (!pageRef.value || !table.value || !currentPage.value) return;
  status.value = "正在导出当前页图片……";
  try {
    const canvas = await captureElement(pageRef.value, options.scale);
    const blob = await canvasToBlob(canvas, options.format);
    const ext = options.format === "jpg" ? "jpg" : "png";
    downloadBlob(
      blob,
      `${table.value.label}${FILE_TAG}_${currentPage.value.title}_第${String(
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
  if (!pageRef.value || !table.value || !currentPage.value) return;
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

onMounted(async () => {
  try {
    await loadVolumes();
    if (selection.value) await loadTable();
  } catch (err) {
    error.value = `无法连接 Node.js 服务：${err.message}`;
  }
});
</script>

<template>
  <div class="app">
    <section class="panel">
      <div class="panel-heading">
        <span>练习设置</span>
        <h2>写字表生成</h2>
        <p>按课选择写字内容，设置书写和导出样式。</p>
      </div>
      <div class="controls">
        <label class="field">
          <span class="field-label">选择年级</span>
          <AppSelect
            :model-value="selection"
            :options="volumeOptions"
            option-label="text"
            :disabled="generating"
            aria-label="选择年级"
            @update:model-value="loadTable"
          />
        </label>

        <label class="field">
          <span class="field-label">格子样式</span>
          <AppSelect
            v-model="options.gridStyle"
            :options="GRID_STYLE_OPTIONS"
            :disabled="generating"
            aria-label="格子样式"
          />
        </label>

        <label class="field">
          <span class="field-label">清晰度</span>
          <AppSelect
            v-model="options.scale"
            :options="SCALE_OPTIONS"
            :disabled="generating"
            aria-label="清晰度"
          />
        </label>

        <label class="field">
          <span class="field-label">图片格式</span>
          <AppSelect
            v-model="options.format"
            :options="IMAGE_FORMAT_OPTIONS"
            :disabled="generating"
            aria-label="图片格式"
          />
        </label>

        <label class="field">
          <span class="field-label">配色方案</span>
          <AppSelect
            v-model="theme"
            :options="THEME_OPTIONS"
            :disabled="generating"
            aria-label="配色方案"
          />
        </label>

        <label class="field">
          <span class="field-label">汉字字体</span>
          <AppSelect
            v-model="hzFont"
            :options="FONT_OPTIONS"
            option-value="key"
            :disabled="generating"
            aria-label="汉字字体"
          />
        </label>

        <div class="field actions">
          <span class="field-label">操作</span>
          <div class="action-row">
            <button
              class="btn primary"
              :disabled="generating || !table"
              @click="startGenerate('zip')"
            >
              {{ generating ? "生成中…" : "一键生成全部图片" }}
            </button>
            <button
              class="btn primary"
              :disabled="generating || !table"
              @click="startGenerate('pdf')"
            >
              {{ generating ? "生成中…" : "一键生成 PDF" }}
            </button>
            <button
              class="btn"
              :disabled="generating || !table"
              @click="downloadCurrentPage"
            >
              导出当前页图片
            </button>
            <button
              class="btn"
              :disabled="generating || !table"
              @click="previewCurrentPage"
            >
              预览当前页
            </button>
          </div>
        </div>
      </div>

      <div class="status-area">
        <p class="status-text">
          <template v-if="status">{{ status }}</template>
          <template v-else-if="table">
            {{ table.label }}共 {{ table.lessonCount }} 课
            {{ table.charCount }} 个生字，每页 {{ CHARS_PER_PAGE }} 个，共
            {{ totalPages }} 张图片。
          </template>
          <template v-else>正在加载数据……</template>
        </p>
        <p v-if="error" class="status-text error">{{ error }}</p>
      </div>
      <div class="brand-side">
        <span class="version-tag">v1.0</span>
      </div>
    </section>

    <div class="main-container">
      <header class="content-header">
        <div>
          <p class="content-eyebrow">练习生成 / 写字表</p>
          <h1>小学汉字写字表生成器</h1>
          <p>按课编排的大字书写练习，支持逐页预览和批量导出。</p>
        </div>
        <span class="content-badge">写字表预览</span>
      </header>

      <main class="preview">
        <div v-if="loading" class="loading">正在加载写字表数据……</div>
        <div v-else ref="pageRef" class="page-shell">
          <CardPage
            v-if="currentPage"
            :grade-label="currentPage.title"
            :page-number="pageNumber"
            :total-pages="totalPages"
            :items="currentPage.items"
            :grid-style="options.gridStyle"
            :total-chars="table?.charCount ?? 0"
            layout="v5"
          >
            <template #head="{ title }">
              <WriteTableHead :title="title" />
            </template>
          </CardPage>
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
            <option v-for="(p, n) in pages" :key="n" :value="n">
              {{ p.title }}（第 {{ n + 1 }} 页）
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
    </div>

    <!-- 批量生成的离屏渲染容器：移出视口，主预览区不跳页 -->
    <div
      v-if="generating"
      ref="offscreenRef"
      class="offscreen-shell"
      aria-hidden="true"
    >
      <CardPage
        v-if="offscreenPage"
        :grade-label="offscreenPage.title"
        :page-number="offscreenIndex + 1"
        :total-pages="totalPages"
        :items="offscreenPage.items"
        :grid-style="options.gridStyle"
        :total-chars="table?.charCount ?? 0"
        layout="v5"
      >
        <template #head="{ title }">
          <WriteTableHead :title="title" />
        </template>
      </CardPage>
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
.page-title {
  font-weight: normal;
}

.main-container {
  display: flex;
}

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

/* .panel {
  width: 100%;
  max-width: 1140px;
  padding: 18px 20px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: var(--card);
} */

.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 18px;
  align-items: flex-end;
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
  justify-content: safe center;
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
    justify-content: safe center;
  }
}
</style>
