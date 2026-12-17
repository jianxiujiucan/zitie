<script setup>
/**
 * 笔顺表页：页面样式与写字表一致，内容由逐笔笔顺与临摹练习组成——
 * 笔顺首行逐笔展示，放不下时自动增加“空拼音行 + 笔顺行”，最后为写字表样式行
 * （拼音格 + 范字 + 组词格，版式6 = StrokeOrderCard）。
 *
 * 数据来源与写字表相同：server data/write/×年级×册.json（{ 课名: [字, …] }），
 * 服务端把每课的字补齐拼音 / 笔画数 / 组词后经 /api/write 返回；
 * 逐笔 SVG 路径另走 /api/grades/:level/strokes（data/strokes/gradeN.json）。
 *
 * 渲染模式（与写字表一致）：
 * - 按课分页：每课从新的一页开始，课名作为页标题；
 * - 一行拼音 + 一行田字格计为 1 组，每页最多 8 组；
 *   优先用后续汉字的笔顺行填满当前页，放不下的笔顺或临摹行接到下一页；
 * - 一课最后一页不足 8 组时用空白占位行补满，保证每页版式高度一致。
 */
import { computed, nextTick, onMounted, reactive, ref } from "vue";
import {
  fetchGradeStrokes,
  fetchWriteTable,
  fetchWriteVolumes,
} from "../api.js";
import CardPage from "../components/CardPage.vue";
import PracticeLayout from "../components/PracticeLayout.vue";
import WriteTableHead from "../components/WriteTableHead.vue";
import GenerateModal from "../components/GenerateModal.vue";
import PreviewModal from "../components/PreviewModal.vue";
import {
  canvasToBlob,
  captureElement,
  downloadBlob,
  exportAllPages,
  exportAllPagesAsPdf,
} from "../utils/export-images.js";
import { getCharRowUnits } from "../utils/stroke-layout.js";

/** 每页行组数：一行拼音 + 一行田字格为 1 组 */
const ROW_UNITS_PER_PAGE = 8;
/** 导出文件名中的业务名 */
const FILE_TAG = "笔顺表";

const volumes = ref([]);
/** 下拉框选中项：`年级序号-册次`，如 "1-上册" */
const selection = ref("");
const table = ref(null);
/** 逐笔 SVG 路径表：{ 字: [path, …] }，未生成数据时为 null（按字回退文字笔画名称） */
const strokeMap = ref(null);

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

/** 汉字字体选项：family 为选中字体的首选字体名（空串表示直接用系统楷体） */
const FONT_OPTIONS = [
  { key: "tyz", family: '"田英章硬笔楷书简"', label: "田英章硬笔楷书简" },
  { key: "jxp", family: '"荆霄鹏楷书"', label: "荆霄鹏楷书" },
  { key: "fzgbk", family: '"方正楷体_GBK"', label: "方正楷体_GBK（默认）" },
  { key: "kaiti", family: "", label: "楷体" },
];

const theme = ref("default");
const hzFont = ref("fzgbk");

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
 * 按课摊平成页：每课从新页开始；一个字实际占多少行组由
 * stroke-layout 统一计算。空间不足时按行拆分字卡片，后续页接着排列，
 * 使一课内除最后一页外均排满 8 组；最后一页用空白占位行补齐。
 */
const pages = computed(() => {
  const out = [];

  const pushPage = (title, items, usedRowUnits) => {
    const placeholders = [];
    let remaining = ROW_UNITS_PER_PAGE - usedRowUnits;
    while (remaining > 0) {
      const placeholderRowUnits = remaining >= 2 ? 2 : 1;
      placeholders.push(makeBlankChar(placeholderRowUnits));
      remaining -= placeholderRowUnits;
    }
    out.push({ title, items: [...items, ...placeholders] });
  };

  for (const lesson of table.value?.lessons ?? []) {
    let items = [];
    let usedRowUnits = 0;

    for (const item of lesson.chars) {
      const rowUnits = getCharRowUnits(
        item,
        strokeMap.value?.[item.char] ?? null
      );
      if (rowUnits > ROW_UNITS_PER_PAGE) {
        console.warn(
          `[笔顺表]「${item.char}」占 ${rowUnits} 组，超过单页 ${ROW_UNITS_PER_PAGE} 组容量`
        );
      }

      // 逐行组装字卡片；页尾空间不足时允许一个字跨页，避免留下可用空行。
      const strokeRowCount = rowUnits - 1;
      let strokeRowStart = 0;
      let practiceRowPending = true;

      while (strokeRowStart < strokeRowCount || practiceRowPending) {
        if (usedRowUnits === ROW_UNITS_PER_PAGE) {
          pushPage(lesson.name, items, usedRowUnits);
          items = [];
          usedRowUnits = 0;
        }

        const availableRowUnits = ROW_UNITS_PER_PAGE - usedRowUnits;
        const strokeRowEnd = Math.min(
          strokeRowCount,
          strokeRowStart + availableRowUnits
        );
        const fragmentStrokeRows = strokeRowEnd - strokeRowStart;
        const includePracticeRow =
          strokeRowEnd === strokeRowCount &&
          fragmentStrokeRows < availableRowUnits;

        items.push({
          ...item,
          strokeRowStart,
          strokeRowEnd,
          showPracticeRow: includePracticeRow,
        });
        usedRowUnits += fragmentStrokeRows + (includePracticeRow ? 1 : 0);
        strokeRowStart = strokeRowEnd;
        if (includePracticeRow) practiceRowPending = false;
      }
    }

    if (items.length) pushPage(lesson.name, items, usedRowUnits);
  }
  return out;
});

/**
 * 空白占位行：StrokeOrderCard 收到空字对象时只渲染格子、不渲染文字。
 * placeholderRowUnits 为 1 时只补一组“拼音行 + 田字格行”。
 */
function makeBlankChar(placeholderRowUnits = 2) {
  return {
    char: "",
    pinyin: "",
    pinyinAll: [],
    strokeCount: 0,
    words: [],
    placeholderRowUnits,
  };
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
    // 写字表数据与逐笔 SVG 并行加载；strokes 为 null 时按字回退文字笔画名称
    const [tableData, strokesData] = await Promise.all([
      fetchWriteTable(Number(level), volume),
      fetchGradeStrokes(Number(level)),
    ]);
    table.value = tableData;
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

const statusText = computed(() => {
  if (status.value) return status.value;
  if (!table.value) return "正在加载数据……";
  return `${table.value.label}共 ${table.value.lessonCount} 课 ${table.value.charCount} 个生字，每页最多 ${ROW_UNITS_PER_PAGE} 行拼音、${ROW_UNITS_PER_PAGE} 行田字格，共 ${totalPages.value} 张图片。`;
});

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
  <PracticeLayout
    sidebar-title="笔顺表生成"
    sidebar-description="选择课程内容，设置笔顺练习和导出样式。"
    eyebrow="练习生成 / 笔顺表"
    title="小学汉字笔顺表生成器"
    subtitle="逐笔展示汉字书写顺序，配合描红格进行笔顺练习。"
    badge="笔顺表预览"
    :selection="selection"
    :selection-options="volumeOptions"
    v-model:grid-style="options.gridStyle"
    v-model:scale="options.scale"
    v-model:format="options.format"
    v-model:theme="theme"
    v-model:hz-font="hzFont"
    :font-options="FONT_OPTIONS"
    :generating="generating"
    :action-disabled="!table"
    :status-text="statusText"
    :error="error"
    :loading="loading"
    loading-text="正在加载笔顺表数据……"
    :page-index="pageIndex"
    :page-number="pageNumber"
    :total-pages="totalPages"
    :pager-items="pages"
    @update:selection="loadTable"
    @generate="startGenerate"
    @download="downloadCurrentPage"
    @preview="previewCurrentPage"
    @go-page="goToPage"
    @preview-ref="pageRef = $event"
  >
    <CardPage
      v-if="currentPage"
      :grade-label="currentPage.title"
      :page-number="pageNumber"
      :total-pages="totalPages"
      :items="currentPage.items"
      :grid-style="options.gridStyle"
      :stroke-map="strokeMap"
      :total-chars="table?.charCount ?? 0"
      layout="v6"
    >
      <template #head="{ title }">
        <WriteTableHead :title="title" />
      </template>
    </CardPage>

    <template #after>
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
          :stroke-map="strokeMap"
          :total-chars="table?.charCount ?? 0"
          layout="v6"
        >
          <template #head="{ title }">
            <WriteTableHead :title="title" />
          </template>
        </CardPage>
      </div>

      <GenerateModal
        v-if="generating"
        :title="generateMode === 'pdf' ? '正在生成 PDF' : '正在生成图片'"
        :done="progress.done"
        :total="progress.total"
        @cancel="cancelGenerate"
      />
      <PreviewModal
        v-if="showPreview"
        :image-url="previewUrl"
        @close="closePreview"
      />
    </template>
  </PracticeLayout>
</template>

<style scoped>
/* 笔顺表专用：预览和导出中的文字统一使用描红灰。 */
:deep(.page-shell .wrapper),
.offscreen-shell :deep(.wrapper) {
  color: #ccc;
}
</style>
