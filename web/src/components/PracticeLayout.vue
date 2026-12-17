<script setup>
import { computed } from "vue";
import PracticeSidebar from "./PracticeSidebar.vue";

const props = defineProps({
  selection: { type: String, default: "" },
  selectionOptions: { type: Array, default: () => [] },
  showLayout: { type: Boolean, default: false },
  layout: { type: String, default: "" },
  layoutOptions: { type: Array, default: () => [] },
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

function setPageRef(element) {
  emit("preview-ref", element);
}
</script>

<template>
  <div class="practice-layout app">
    <PracticeSidebar
      :selection="selection"
      :selection-options="selectionOptions"
      :show-layout="showLayout"
      :layout="layout"
      :layout-options="layoutOptions"
      :generating="generating"
      :action-disabled="actionDisabled"
      :status-text="statusText"
      :error="error"
      @update:selection="emit('update:selection', $event)"
      @update:layout="emit('update:layout', $event)"
      @generate="emit('generate', $event)"
      @download="emit('download')"
      @preview="emit('preview')"
    />

    <div class="main-container">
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

  .practice-layout .main-container {
    overflow: visible;
    padding: 22px 16px 30px;
  }

}

@media (max-width: 480px) {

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

}
</style>
