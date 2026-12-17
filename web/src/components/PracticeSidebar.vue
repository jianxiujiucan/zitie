<script setup>
import AppSelect from "./AppSelect.vue";
import {
  FONT_OPTIONS,
  GRID_STYLE_OPTIONS,
  IMAGE_FORMAT_OPTIONS,
  SCALE_OPTIONS,
  THEME_OPTIONS,
} from "../utils/control-options.js";
import { practiceSettings } from "../utils/practice-settings.js";

defineProps({
  selection: { type: String, default: "" },
  selectionOptions: { type: Array, default: () => [] },
  showLayout: { type: Boolean, default: false },
  layout: { type: String, default: "" },
  layoutOptions: { type: Array, default: () => [] },
  generating: { type: Boolean, default: false },
  actionDisabled: { type: Boolean, default: false },
  statusText: { type: String, default: "" },
  error: { type: String, default: "" },
});

const emit = defineEmits([
  "update:selection",
  "update:layout",
  "generate",
  "download",
  "preview",
]);
</script>

<template>
  <section class="practice-sidebar" aria-label="练习设置">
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
          v-model="practiceSettings.gridStyle"
          :options="GRID_STYLE_OPTIONS"
          :disabled="generating"
          aria-label="格子样式"
        />
      </label>

      <label class="field">
        <span class="field-label">清晰度</span>
        <AppSelect
          v-model="practiceSettings.scale"
          :options="SCALE_OPTIONS"
          :disabled="generating"
          aria-label="清晰度"
        />
      </label>

      <label class="field">
        <span class="field-label">图片格式</span>
        <AppSelect
          v-model="practiceSettings.format"
          :options="IMAGE_FORMAT_OPTIONS"
          :disabled="generating"
          aria-label="图片格式"
        />
      </label>

      <label class="field">
        <span class="field-label">配色方案</span>
        <AppSelect
          v-model="practiceSettings.theme"
          :options="THEME_OPTIONS"
          :disabled="generating"
          aria-label="配色方案"
        />
      </label>

      <label class="field">
        <span class="field-label">汉字字体</span>
        <AppSelect
          v-model="practiceSettings.hzFont"
          :options="FONT_OPTIONS"
          option-value="key"
          :disabled="generating"
          aria-label="汉字字体"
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

    <div class="status-area" aria-live="polite">
      <p class="status-text">{{ statusText }}</p>
      <p v-if="error" class="status-text error">{{ error }}</p>
    </div>
    <div class="brand-side">
      <span class="version-tag">v1.0</span>
    </div>
  </section>
</template>

<style scoped>
.practice-sidebar {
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

.controls {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 16px;
}

.field {
  width: 100%;
  min-width: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
}

.field-label {
  width: 50px;
  flex: 0 0 auto;
  color: var(--ink-soft);
  font-size: 12px;
  white-space: nowrap;
}

.field :deep(.app-select) {
  width: 0;
  min-width: 0;
  flex: 1 1 auto;
}

.action-row {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.btn {
  width: 100%;
  padding: 9px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  color: var(--ink);
  font-size: 14px;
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
  border-color: var(--brand);
  background: var(--brand);
  color: #fff;
  font-weight: 600;
}

.btn.primary:hover:not(:disabled) {
  background: var(--brand-strong);
}

.status-area {
  margin-top: 14px;
}

.status-text {
  margin: 8px 0 0;
  color: var(--ink-soft);
  font-size: 13px;
}

.status-text.error {
  color: var(--warn);
}

.brand-side {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: auto;
  padding-top: 18px;
  border-top: 1px solid #edf0ed;
}

.version-tag {
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--brand-soft);
  color: var(--brand);
  font-size: 12px;
}

@media (max-width: 820px) {
  .practice-sidebar {
    width: 100%;
    flex-basis: auto;
    overflow: visible;
    border-right: 0;
    border-bottom: 1px solid #e2e7e3;
  }

  .controls {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .operate {
    grid-column: 1 / -1;
  }
}

@media (max-width: 480px) {
  .controls {
    grid-template-columns: 1fr;
  }
}
</style>
