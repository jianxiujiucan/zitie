<script setup>
import { computed, watch } from "vue";
import AppSelect from "./AppSelect.vue";
import {
  GRID_STYLE_OPTIONS,
  IMAGE_FORMAT_OPTIONS,
  SCALE_OPTIONS,
  THEME_OPTIONS,
} from "../utils/control-options.js";

const props = defineProps({
  sidebarTitle: { type: String, required: true },
  sidebarDescription: { type: String, default: "" },
  eyebrow: { type: String, required: true },
  title: { type: String, required: true },
  subtitle: { type: String, default: "" },
  badge: { type: String, required: true },
  selection: { type: String, default: "" },
  selectionOptions: { type: Array, default: () => [] },
  showLayout: { type: Boolean, default: false },
  layout: { type: String, default: "" },
  layoutOptions: { type: Array, default: () => [] },
  gridStyle: { type: String, required: true },
  scale: { type: Number, required: true },
  format: { type: String, required: true },
  theme: { type: String, required: true },
  hzFont: { type: String, required: true },
  fontOptions: { type: Array, default: () => [] },
  generating: { type: Boolean, default: false },
  actionDisabled: { type: Boolean, default: false },
  statusText: { type: String, default: "" },
  error: { type: String, default: "" },
  loading: { type: Boolean, default: false },
  loadingText: { type: String, default: "正在加载数据……" },
  pageIndex: { type: Number, required: true },
  pageNumber: { type: Number, required: true },
  totalPages: { type: Number, required: true },
  pagerItems: { type: Array, default: null },
});

const emit = defineEmits([
  "update:selection",
  "update:layout",
  "update:gridStyle",
  "update:scale",
  "update:format",
  "update:theme",
  "update:hzFont",
  "generate",
  "download",
  "preview",
  "go-page",
  "preview-ref",
]);

const pageOptions = computed(() => {
  if (props.pagerItems?.length) {
    return props.pagerItems.map((page, index) => ({
      value: index,
      label: `${page.title}（第 ${index + 1} 页）`,
    }));
  }
  return Array.from({ length: props.totalPages }, (_, index) => ({
    value: index,
    label: `第 ${index + 1} 页`,
  }));
});

watch(
  () => props.theme,
  (theme) => {
    document.documentElement.dataset.theme = theme;
  },
  { immediate: true }
);

watch(
  () => [props.hzFont, props.fontOptions],
  ([fontKey, fontOptions]) => {
    const option = fontOptions.find((item) => item.key === fontKey);
    const fallback =
      '"KaiTi", "STKaiti", "Kaiti SC", "楷体", "Kaiti TC", serif';
    document.documentElement.style.setProperty(
      "--hz-font",
      option?.family ? `${option.family}, ${fallback}` : fallback
    );
  },
  { immediate: true, deep: true }
);

function setPageRef(element) {
  emit("preview-ref", element);
}
</script>

<template>
  <div class="practice-layout app">
    <section class="panel">
      <!-- <div class="panel-heading">
        <span>练习设置</span>
        <h2>{{ sidebarTitle }}</h2>
        <p>{{ sidebarDescription }}</p>
      </div> -->

      <div class="controls">
        <label class="field">
          <span class="field-label">选择年级</span>
          <AppSelect
            :model-value="selection"
            :options="selectionOptions"
            option-label="text"
            :disabled="generating"
            aria-label="选择年级"
            @update:model-value="emit('update:selection', $event)"
          />
        </label>

        <label v-if="showLayout" class="field">
          <span class="field-label">页面样式</span>
          <AppSelect
            :model-value="layout"
            :options="layoutOptions"
            option-value="key"
            :disabled="generating"
            aria-label="页面样式"
            @update:model-value="emit('update:layout', $event)"
          />
        </label>

        <label class="field">
          <span class="field-label">格子样式</span>
          <AppSelect
            :model-value="gridStyle"
            :options="GRID_STYLE_OPTIONS"
            :disabled="generating"
            aria-label="格子样式"
            @update:model-value="emit('update:gridStyle', $event)"
          />
        </label>

        <label class="field">
          <span class="field-label">清晰度</span>
          <AppSelect
            :model-value="scale"
            :options="SCALE_OPTIONS"
            :disabled="generating"
            aria-label="清晰度"
            @update:model-value="emit('update:scale', $event)"
          />
        </label>

        <label class="field">
          <span class="field-label">图片格式</span>
          <AppSelect
            :model-value="format"
            :options="IMAGE_FORMAT_OPTIONS"
            :disabled="generating"
            aria-label="图片格式"
            @update:model-value="emit('update:format', $event)"
          />
        </label>

        <label class="field">
          <span class="field-label">配色方案</span>
          <AppSelect
            :model-value="theme"
            :options="THEME_OPTIONS"
            :disabled="generating"
            aria-label="配色方案"
            @update:model-value="emit('update:theme', $event)"
          />
        </label>

        <label class="field">
          <span class="field-label">汉字字体</span>
          <AppSelect
            :model-value="hzFont"
            :options="fontOptions"
            option-value="key"
            :disabled="generating"
            aria-label="汉字字体"
            @update:model-value="emit('update:hzFont', $event)"
          />
        </label>

        <div class="operate">
          <div class="action-row">
            <button
              class="btn primary"
              :disabled="generating || actionDisabled"
              @click="emit('generate', 'zip')"
            >
              {{ generating ? "生成中…" : "一键生成全部图片" }}
            </button>
            <button
              class="btn primary"
              :disabled="generating || actionDisabled"
              @click="emit('generate', 'pdf')"
            >
              {{ generating ? "生成中…" : "一键生成 PDF" }}
            </button>
            <button
              class="btn"
              :disabled="generating || actionDisabled"
              @click="emit('download')"
            >
              导出当前页图片
            </button>
            <button
              class="btn"
              :disabled="generating || actionDisabled"
              @click="emit('preview')"
            >
              预览当前页
            </button>
          </div>
        </div>
      </div>

      <div class="status-area">
        <p class="status-text">{{ statusText }}</p>
        <p v-if="error" class="status-text error">{{ error }}</p>
      </div>
      <div class="brand-side">
        <span class="version-tag">v1.0</span>
      </div>
    </section>

    <div class="main-container">
      <!-- <header class="content-header">
        <div>
          <p class="content-eyebrow">{{ eyebrow }}</p>
          <h1>{{ title }}</h1>
          <p>{{ subtitle }}</p>
        </div>
        <span class="content-badge">{{ badge }}</span>
      </header> -->

      <main class="preview">
        <div v-if="loading" class="loading">{{ loadingText }}</div>
        <div v-else :ref="setPageRef" class="page-shell">
          <slot />
        </div>
      </main>

      <nav class="pager">
        <button
          class="btn"
          :disabled="pageNumber <= 1 || generating"
          @click="emit('go-page', pageIndex - 1)"
        >
          上一页
        </button>
        <div class="pager-info">
          <select
            class="pager-select"
            :value="pageIndex"
            :disabled="generating"
            @change="emit('go-page', Number($event.target.value))"
          >
            <option
              v-for="option in pageOptions"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </option>
          </select>
          <span class="page-total">共 {{ totalPages }} 页</span>
        </div>
        <button
          class="btn"
          :disabled="pageNumber >= totalPages || generating"
          @click="emit('go-page', pageIndex + 1)"
        >
          下一页
        </button>
      </nav>

      <slot name="footer" />
    </div>

    <slot name="after" />
  </div>
</template>

<style scoped>
.practice-layout.app {
  height: calc(100vh - 68px);
  display: flex;
  overflow: hidden;
}

.practice-layout .main-container {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  overflow: auto;

  background: #fff;
}

.practice-layout .panel {
  width: 276px;
  flex: 0 0 276px;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 22px;
  overflow-y: auto;
  padding: 24px 20px;
  border-right: 1px solid #e2e7e3;
  color: var(--ink);
  background: #fff;
}

.practice-layout .panel-heading {
  padding-bottom: 20px;
  border-bottom: 1px solid #edf0ed;
}

.practice-layout .panel-heading span,
.practice-layout .content-eyebrow {
  display: block;
  margin: 0 0 7px;
  color: var(--brand-strong);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.12em;
}

.practice-layout .panel-heading h2 {
  margin: 0;
  color: var(--ink);
  font-size: 20px;
  font-weight: 600;
}

.practice-layout .panel-heading p {
  margin: 8px 0 0;
  color: #8a918c;
  font-size: 12px;
  line-height: 1.6;
}

.practice-layout .controls {
  display: flex;
  flex-direction: column;
  flex-wrap: nowrap;
  align-items: stretch;
  gap: 16px;
}

.practice-layout .field {
  width: 100%;
  min-width: 0;
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.practice-layout .field:not(.actions) {
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: center;
  gap: 12px;
}

.practice-layout .field-label {
  color: var(--ink-soft);
  font-size: 12px;
  width: 50px;
}

.practice-layout .field:not(.actions) .field-label {
  flex: 0 0 auto;
  white-space: nowrap;
}

.practice-layout .field:not(.actions) .app-select {
  width: 0;
  min-width: 0;
  flex: 1 1 auto;
}

.practice-layout .action-row {
  display: flex;
  flex-direction: column;
  flex-wrap: wrap;
  gap: 9px;
}

.practice-layout .action-row .btn {
  width: 100%;
}

.practice-layout .btn {
  padding: 9px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  color: var(--ink);
  font-size: 14px;
  transition: all 0.15s ease;
}

.practice-layout .btn:hover:not(:disabled) {
  border-color: var(--cb-trace);
  background: var(--cb-hover);
}

.practice-layout .btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.practice-layout .btn.primary {
  border-color: var(--brand);
  background: var(--brand);
  color: #fff;
  font-weight: 600;
}

.practice-layout .btn.primary:hover:not(:disabled) {
  background: var(--brand-strong);
}

.practice-layout .status-area {
  margin-top: 14px;
}

.practice-layout .status-text {
  margin: 8px 0 0;
  color: var(--ink-soft);
  font-size: 13px;
}

.practice-layout .status-text.error {
  color: var(--warn);
}

.practice-layout .brand-side {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: auto;
  padding-top: 18px;
  border-top: 1px solid #edf0ed;
}

.practice-layout .version-tag {
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--brand-soft);
  color: var(--brand);
  font-size: 12px;
}

.practice-layout .content-header {
  width: 100%;
  max-width: 1140px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
}

.practice-layout .content-header h1 {
  margin: 0;
  color: #292e2a;
  font-size: 24px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.practice-layout .content-header p:not(.content-eyebrow) {
  margin: 8px 0 0;
  color: #7a837d;
  font-size: 13px;
  line-height: 1.6;
}

.practice-layout .content-badge {
  flex: 0 0 auto;
  padding: 6px 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #fff;
  color: var(--brand-strong);
  font-size: 12px;
}

.practice-layout .preview {
  width: 100%;
  display: flex;
  justify-content: safe center;
  overflow-x: auto;
  padding: 4px 0 8px;
}

.practice-layout .page-shell {
  flex: 0 0 auto;
}

.practice-layout .loading {
  padding: 60px 0;
  color: var(--ink-soft);
}

.practice-layout .pager {
  display: flex;
  align-items: center;
  gap: 18px;
  margin: 0 0 18px;
}

.practice-layout .pager-info {
  display: flex;
  align-items: center;
  gap: 2px;
  color: var(--ink-soft);
  font-size: 13px;
}

.practice-layout .pager-select {
  max-width: 220px;
  padding: 6px 10px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  color: var(--ink);
  font-size: 14px;
}

.practice-layout .page-total {
  color: var(--ink-soft);
  font-size: 13px;
}

.practice-layout :deep(.foot) {
  max-width: 1140px;
  color: #9c9384;
  font-size: 12px;
  line-height: 1.7;
}

.practice-layout :deep(.foot p) {
  margin: 0;
}

.practice-layout :deep(.offscreen-shell) {
  position: fixed;
  top: 0;
  left: -10000px;
  pointer-events: none;
}

@media (max-width: 820px) {
  .practice-layout.app {
    height: auto;
    min-height: calc(100vh - 110px);
    flex-direction: column;
    overflow: visible;
  }

  .practice-layout .panel {
    width: 100%;
    flex-basis: auto;
    overflow: visible;
    border-right: 0;
    border-bottom: 1px solid #e2e7e3;
  }

  .practice-layout .controls {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .practice-layout .field.actions {
    grid-column: 1 / -1;
  }

  .practice-layout .main-container {
    overflow: visible;
    padding: 22px 16px 30px;
  }

  .practice-layout .content-header h1 {
    font-size: 21px;
  }
}

@media (max-width: 480px) {
  .practice-layout .controls {
    grid-template-columns: 1fr;
  }

  .practice-layout .pager {
    width: 100%;
    justify-content: center;
    gap: 8px;
  }

  .practice-layout .pager .btn {
    padding: 8px 10px;
    white-space: nowrap;
  }

  .practice-layout .pager-select {
    max-width: 132px;
  }

  .practice-layout .pager-info {
    white-space: nowrap;
  }

  .practice-layout .content-badge {
    display: none;
  }
}
</style>
