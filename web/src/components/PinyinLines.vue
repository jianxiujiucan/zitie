<script setup>
import { computed } from 'vue';

const props = defineProps({
  /** 带声调的拼音，例如 “hǎo” */
  text: { type: String, default: '' },
  /** 四线三格中每一格的高度（px） */
  rowHeight: { type: Number, default: 28 },
});

/** 拼音越长字号越小，保证不会超出四线三格的宽度 */
const fontSize = computed(() => {
  const len = props.text.length;
  const scale = len <= 4 ? 1.3 : len <= 6 ? 1.05 : len <= 8 ? 0.9 : 0.78;
  return Math.round(props.rowHeight * scale);
});
</script>

<template>
  <div class="pinyin-lines" :style="{ height: `${rowHeight * 3}px` }">
    <span class="rule rule-top"></span>
    <span class="rule rule-upper" :style="{ top: `${rowHeight}px` }"></span>
    <span class="rule rule-lower" :style="{ top: `${rowHeight * 2}px` }"></span>
    <span class="rule rule-bottom"></span>
    <span
      class="pinyin-text"
      :style="{
        top: `${rowHeight}px`,
        height: `${rowHeight}px`,
        fontSize: `${fontSize}px`,
      }"
      >{{ text }}</span
    >
  </div>
</template>

<style scoped>
.pinyin-lines {
  position: relative;
  width: 100%;
}

.rule {
  position: absolute;
  left: 0;
  right: 0;
  height: 1px;
  background: #dca6a6;
}

.rule-top {
  top: 0;
}

.rule-bottom {
  bottom: 0;
}

.pinyin-text {
  position: absolute;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--py-font);
  line-height: 1;
  letter-spacing: 0.02em;
  color: #1f5d59;
  white-space: nowrap;
}
</style>
