<script setup>
import { computed } from 'vue';
import StrokeSteps from './StrokeSteps.vue';

const props = defineProps({
  /** 汉字数据对象；为空时渲染无字空行（格线完整），保证每页排版一致 */
  item: { type: Object, default: null },
  /** 描红格线样式：米字格 mi / 田字格 tian / 无格 none */
  gridStyle: { type: String, default: 'mi' },
  /** 该字的逐笔 SVG path 数组（已烘焙 y 翻转）；无数据或笔画数不符时回退文字笔画名称 */
  strokePaths: { type: Array, default: null },
});

const hasGrid = computed(() => props.gridStyle !== 'none');
const showDiagonal = computed(() => props.gridStyle === 'mi');

/** 有 SVG 数据且与 cnchar 笔画数一致才用图形笔顺，否则回退文字（不大改、不静默） */
const useStrokeSvg = computed(() => {
  if (!props.item || !props.strokePaths) return false;
  if (props.strokePaths.length !== props.item.strokeCount) {
    console.warn(
      `[笔顺图]「${props.item.char}」SVG 笔画数（${props.strokePaths.length}）与数据笔画数（${props.item.strokeCount}）不一致，回退文字显示`,
    );
    return false;
  }
  return true;
});
</script>

<template>
  <article class="copybook-row" :class="{ 'is-empty': !item }">
    <div class="row-top">
      <!-- 左列：楷体大字，无格线 -->
      <div class="big-char">{{ item?.char ?? '' }}</div>

      <div class="row-info">
        <div class="info-line stroke-line">
          <template v-if="item">
            <span class="info-label">笔顺：</span>
            <StrokeSteps v-if="useStrokeSvg" :paths="strokePaths" />
            <ol v-else class="stroke-list">
              <li v-for="(name, i) in item.strokeNames" :key="i" class="stroke-chip">
                <b>{{ i + 1 }}</b>{{ name }}
              </li>
            </ol>
          </template>
        </div>

        <div class="info-line meta-line">
          <template v-if="item">
            <span class="meta-item">结构：{{ item.structure || '—' }}</span>
            <span class="meta-item">部首：{{ item.radical || '—' }}</span>
            <span class="meta-item meta-words">
              组词：
              <i v-for="word in item.words" :key="word" class="word-chip">{{ word }}</i>
              <i v-if="!item.words.length" class="word-chip is-empty">—</i>
            </span>
          </template>
        </div>

        <div class="info-line pinyin-line">
          <span v-if="item" class="pinyin-text">{{ item.pinyin }}</span>
          <!-- 空白四线三格，供书写练习 -->
          <div class="pinyin-practice">
            <i v-for="n in 6" :key="n" class="pp-cell"></i>
          </div>
        </div>
      </div>
    </div>

    <!-- 2 行 × 10 列描红格：首行浅绿范字，次行空白 -->
    <div class="trace-grid">
      <div v-for="i in 20" :key="i" class="trace-cell">
        <svg v-if="hasGrid" class="trace-lines" viewBox="0 0 100 130" preserveAspectRatio="none" aria-hidden="true">
          <line x1="0" y1="65" x2="100" y2="65" />
          <line x1="50" y1="0" x2="50" y2="130" />
          <template v-if="showDiagonal">
            <line x1="0" y1="0" x2="100" y2="130" />
            <line x1="100" y1="0" x2="0" y2="130" />
          </template>
        </svg>
        <span v-if="item && i <= 10" class="trace-char">{{ item.char }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.copybook-row {
  border: 1.5px solid var(--cb-line);
  background: #ffffff;
}

/* ---- 上部：左大字 + 右三行 ---- */
.row-top {
  display: flex;
  height: 162px;
}

.big-char {
  flex: 0 0 auto;
  width: 190px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-right: 1px solid var(--cb-line);
  font-family: var(--hz-font);
  font-size: 120px;
  line-height: 1;
  color: #23211f;
}

.row-info {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.info-line {
  display: flex;
  align-items: center;
  padding: 0 14px;
}

.info-line + .info-line {
  border-top: 1px solid var(--cb-line);
}

.stroke-line {
  height: 48px;
  gap: 4px;
}

.info-label {
  flex: 0 0 auto;
  font-size: 17px;
  color: var(--ink);
}

/* 回退用的文字笔画名称 chips */
.stroke-list {
  display: flex;
  flex-wrap: wrap;
  gap: 3px 4px;
  margin: 0;
  padding: 0;
  list-style: none;
  overflow: hidden;
}

.stroke-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  border: 1px solid #e3ded4;
  border-radius: 6px;
  background: #fbfaf7;
  font-size: 11.5px;
  color: #4b463f;
}

.stroke-chip b {
  font-size: 10px;
  font-weight: 600;
  color: #a9a094;
}

.meta-line {
  height: 48px;
  gap: 26px;
  font-size: 17px;
  color: var(--ink);
}

.meta-words {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}

.word-chip {
  padding: 3px 9px;
  border-radius: 999px;
  background: #eaf3f1;
  color: #2b6b67;
  font-size: 14px;
  font-style: normal;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.word-chip.is-empty {
  background: #f2efe9;
  color: #a9a094;
}

/* ---- 拼音行：左拼音文本 + 右 6 格空白四线三格 ---- */
.pinyin-line {
  flex: 1 1 auto;
  gap: 12px;
}

.pinyin-text {
  flex: 0 0 auto;
  width: 170px;
  font-family: var(--py-font);
  font-size: 32px;
  color: #1f5d59;
}

.pinyin-practice {
  position: relative;
  flex: 1 1 auto;
  height: 56px;
  display: flex;
  border-top: 1px solid var(--cb-line);
  border-bottom: 1px solid var(--cb-line);
}

/* 中间两条虚线（四线三格） */
.pinyin-practice::before,
.pinyin-practice::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  border-top: 1px dashed var(--cb-line-soft);
}

.pinyin-practice::before {
  top: 33.3%;
}

.pinyin-practice::after {
  top: 66.6%;
}

.pp-cell {
  flex: 1 1 0;
  border-left: 1px dashed var(--cb-line-soft);
}

.pp-cell:first-child {
  border-left: none;
}

/* ---- 描红格 ---- */
.trace-grid {
  display: grid;
  grid-template-columns: repeat(10, 1fr);
  border-top: 1.5px solid var(--cb-line);
}

.trace-cell {
  position: relative;
  height: 130px;
  border-right: 1px solid var(--cb-line);
  border-bottom: 1px solid var(--cb-line);
}

/* 最右列与最下行的边框由格外框补齐，避免双边 */
.trace-cell:nth-child(10n) {
  border-right: none;
}

.trace-cell:nth-child(n + 11) {
  border-bottom: none;
}

.trace-lines {
  position: absolute;
  /* 不用 inset 简写：html2canvas 不支持，导出时会丢定位 */
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}

.trace-lines line {
  stroke: var(--cb-line-soft);
  stroke-width: 1;
  stroke-dasharray: 5 4;
}

.trace-char {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--hz-font);
  font-size: 88px;
  line-height: 1;
  color: var(--cb-trace);
}
</style>
