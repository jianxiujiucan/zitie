<script setup>
import { computed } from 'vue';

/**
 * 课本式累积笔顺图：第 N 格 = 前 N-1 笔（黑）+ 第 N 笔（红），最后一格是完整的字。
 * paths 来自 hanzi-writer-data，构建时已把 y 轴翻转烘焙进坐标，
 * 因此这里无需任何 SVG transform（html2canvas 对 transform 支持不稳）。
 */
const props = defineProps({
  /** 逐笔 SVG path 数组（1024×1024 坐标系，y 已翻转） */
  paths: { type: Array, required: true },
});

/** 格子尺寸按笔画数分档，保证 23 画的字也能在卡片里完整放下 */
const cellSize = computed(() => {
  const n = props.paths.length;
  if (n <= 10) return 40;
  if (n <= 16) return 34;
  return 26;
});
</script>

<template>
  <ol class="stroke-steps" :style="{ '--cell': `${cellSize}px` }">
    <li v-for="(_, i) in paths" :key="i" class="step-cell">
      <svg viewBox="0 0 1024 1024" :width="cellSize" :height="cellSize" aria-hidden="true">
        <path v-for="(d, j) in paths.slice(0, i + 1)" :key="j" :d="d" :fill="j === i ? '#c53f3f' : '#23211f'" />
      </svg>
    </li>
  </ol>
</template>

<style scoped>
.stroke-steps {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.step-cell {
  flex: 0 0 auto;
  width: var(--cell);
  height: var(--cell);
  border: 1px solid #e3ded4;
  border-radius: 4px;
  background: #fbfaf7;
  line-height: 0;
}

.step-cell svg {
  display: block;
}
</style>
