<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from "vue";
import { fetchGrade, fetchGrades, fetchGradeStrokes } from "../api.js";
import CardPage from "../components/CardPage.vue";
import PracticeLayout from "../components/PracticeLayout.vue";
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

/** 汉字字体选项：family 为选中字体的首选字体名（空串表示直接用系统楷体） */
const FONT_OPTIONS = [
  { key: "tyz", family: '"田英章硬笔楷书简"', label: "田英章楷书(需本地安装)" },
  // { key: "jxp", family: '"荆霄鹏楷书"', label: "荆霄鹏楷书" },
  { key: "fzgbk", family: '"方正楷体_GBK"', label: "方正楷体(需本地安装)" },
  { key: "kaiti", family: "", label: "楷体" },
];

const theme = ref("default");
const hzFont = ref("kaiti");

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

const statusText = computed(() => {
  if (status.value) return status.value;
  if (!grade.value) return "正在加载数据……";
  return `${grade.value.label}共 ${grade.value.count} 个生字，每页 ${charsPerPage.value} 个，共 ${totalPages.value} 张图片。`;
});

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
  <PracticeLayout
    sidebar-title="字帖生成"
    sidebar-description="选择练习内容，调整字帖和导出样式。"
    eyebrow="练习生成 / 字帖"
    :title="pageTitle"
    :subtitle="pageSubtitle"
    badge="字帖预览"
    :selection="selection"
    :selection-options="gradeOptions"
    :show-layout="!fixedLayout"
    v-model:layout="layout"
    :layout-options="LAYOUTS"
    v-model:grid-style="options.gridStyle"
    v-model:scale="options.scale"
    v-model:format="options.format"
    v-model:theme="theme"
    v-model:hz-font="hzFont"
    :font-options="FONT_OPTIONS"
    :generating="generating"
    :action-disabled="!grade"
    :status-text="statusText"
    :error="error"
    :loading="loading"
    loading-text="正在加载汉字数据……"
    :page-index="pageIndex"
    :page-number="pageNumber"
    :total-pages="totalPages"
    @update:selection="loadGrade"
    @generate="startGenerate"
    @download="downloadCurrentPage"
    @preview="previewCurrentPage"
    @go-page="goToPage"
    @preview-ref="pageRef = $event"
  >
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

    <template #footer>
      <footer class="foot"></footer>
    </template>

    <template #after>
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
