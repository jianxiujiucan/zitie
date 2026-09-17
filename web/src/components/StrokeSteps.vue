<script setup>
import { computed } from "vue";

/**
 * 课本式累积笔顺：第 N 个字 = 前 N-1 笔（黑）+ 第 N 笔（红），最后一个是完整的字。
 * paths 来自 hanzi-writer-data，构建时已把 y 轴翻转烘焙进坐标，
 * 因此这里无需任何 SVG transform（html2canvas 对 transform 支持不稳）。
 * 字帖版式：无格框，纯字横向排列。
 */
const props = defineProps({
  /** 逐笔 SVG path 数组（1024×1024 坐标系，y 已翻转） */
  paths: { type: Array, required: true },
});

/** 字号按笔画数分档：笔画多的字缩小字号，保证一行（content 区约 5var(--grid-size)）能放下 23 画 */
const cellSize = computed(() => (props.paths.length <= 15 ? 24 : 18));
const cellGap = computed(() => (props.paths.length <= 15 ? 2 : 1));
</script>

<template>
  <ol class="stroke-steps" :style="{ gap: `${cellGap}px` }">
    <li v-for="(_, i) in paths" :key="i" class="step-cell">
      <svg
        viewBox="0 0 1024 1024"
        :width="cellSize"
        :height="cellSize"
        aria-hidden="true"
      >
        <path
          v-for="(d, j) in paths.slice(0, i + 1)"
          :key="j"
          :d="d"
          :fill="j === i ? 'var(--cb-stroke-red)' : '#000'"
        />
      </svg>
    </li>
  </ol>
</template>

<style scoped>
.stroke-steps {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  margin: 0;
  padding: 0;
  list-style: none;
}

.step-cell {
  flex: 0 0 auto;
  line-height: 0;
}

.step-cell svg {
  display: block;
}
</style>
