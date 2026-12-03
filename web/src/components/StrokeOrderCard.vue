<script setup>
import { computed } from "vue";
import PinyinChart from "./PinyinChart.vue";
import {
  buildStrokeRows,
  CELLS_PER_ROW,
  getDisplayedStrokeTotal,
} from "../utils/stroke-layout.js";

/**
 * 笔顺表卡片
 * 笔顺首行第 1 格为范字，其余 7 格放逐笔笔顺；放不下的笔画转到后续行，
 * 每个续行上方都有一行空白拼音格，且 8 格均可继续放笔画。
 * 最后一行复用写字表的 PinyinChart（拼音格 + 4 范字 + 4 组词格），
 */
const props = defineProps({
  /** 汉字数据对象；空字（占位行）时只渲染格子，placeholderRowUnits 为 1 时只补一组空行 */
  item: { type: Object, default: null },
  /** 描红格线样式：米字格 mi（加对角虚线）/ 田字格 tian（只留十字线）/ 无格 none */
  gridStyle: { type: String, default: "tian" },
  /** 该字的逐笔 SVG path 数组（已烘焙 y 翻转）；无数据或笔画数不符时回退文字笔画名称 */
  strokePaths: { type: Array, default: null },
});

/** 笔画顺序SVG尺寸 */
const STEP_SIZE = 52;

const hasGrid = computed(() => props.gridStyle !== "none");
const showDiagonal = computed(() => props.gridStyle === "mi");

/** 有 SVG 数据且与数据笔画数一致才用图形笔顺，否则回退文字（与版式1 同一策略） */
const useStrokeSvg = computed(() => {
  if (!props.item?.char || !props.strokePaths) return false;
  if (props.strokePaths.length !== props.item.strokeCount) {
    console.warn(
      `[笔顺图]「${props.item.char}」SVG 笔画数（${props.strokePaths.length}）与数据笔画数（${props.item.strokeCount}）不一致，回退文字显示`
    );
    return false;
  }
  return true;
});

/** 当前展示方式下需要排入格子的笔画总数 */
const strokeTotal = computed(() =>
  getDisplayedStrokeTotal(props.item, props.strokePaths)
);

/** 按真实格宽拆分后的笔顺行；跨页片段只渲染本页分到的行，并保留原始行号 */
const strokeRows = computed(() => {
  const rows = buildStrokeRows(strokeTotal.value);
  const start = props.item?.strokeRowStart ?? 0;
  const end = props.item?.strokeRowEnd ?? rows.length;
  return rows.slice(start, end).map((row, index) => ({
    row,
    rowIndex: start + index,
  }));
});

/** 跨页时只有最后一个片段渲染临摹行；一组空白占位卡片也不渲染临摹行 */
const showPracticeRow = computed(
  () =>
    props.item?.showPracticeRow ?? props.item?.placeholderRowUnits !== 1
);
</script>

<template>
  <!-- 笔顺可占多行；首行显示拼音、笔画数和范字，续行只保留空白拼音格与剩余笔顺 -->
  <template
    v-for="({ row, rowIndex }, rowPosition) in strokeRows"
    :key="rowIndex"
  >
    <article class="wrapper">
      <div class="pinyin">
        <svg
          viewBox="0 0 640 52"
          preserveAspectRatio="none"
          aria-hidden="true"
          class="py-lines"
        >
          <line x1="0" y1="18" x2="640" y2="18"></line>
          <line x1="0" y1="34" x2="640" y2="34"></line>
        </svg>
        <ul>
          <li v-for="n in CELLS_PER_ROW" :key="n">
            <p
              v-if="rowIndex === 0 && n <= 1"
              class="char"
              :class="{ 'is-small': item?.pinyin?.length > 5 }"
            >
              {{ item?.pinyin ?? "" }}
            </p>
            <!-- 字表未收录的字 strokeCount 为 0，留空不显示 -->
            <p
              v-if="rowIndex === 0 && n === 2 && item?.strokeCount"
              class="stroke-count"
            >
              共{{ item.strokeCount }}笔
            </p>
          </li>
        </ul>
      </div>
    </article>
    <div
      class="stroke-row"
      :class="{
        standalone: !showPracticeRow && rowPosition === strokeRows.length - 1,
      }"
    >
      <ul>
        <li v-if="rowIndex === 0">
          <svg
            v-if="hasGrid"
            class="grid-lines"
            viewBox="0 0 72 72"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <line x1="0" y1="36" x2="72" y2="36" />
            <line x1="36" y1="0" x2="36" y2="72" />
            <template v-if="showDiagonal">
              <line x1="0" y1="0" x2="72" y2="72" />
              <line x1="72" y1="0" x2="0" y2="72" />
            </template>
          </svg>
          <p class="character">{{ item?.char }}</p>
        </li>
        <li v-for="(s, cellIndex) in row" :key="cellIndex">
          <svg
            v-if="hasGrid"
            class="grid-lines"
            viewBox="0 0 72 72"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <line x1="0" y1="36" x2="72" y2="36" />
            <line x1="36" y1="0" x2="36" y2="72" />
            <template v-if="showDiagonal">
              <line x1="0" y1="0" x2="72" y2="72" />
              <line x1="72" y1="0" x2="0" y2="72" />
            </template>
          </svg>
          <svg
            v-if="useStrokeSvg && s !== null"
            class="step"
            viewBox="0 0 1024 1024"
            :width="STEP_SIZE"
            :height="STEP_SIZE"
            aria-hidden="true"
          >
            <path
              v-for="(d, j) in strokePaths.slice(0, s + 1)"
              :key="j"
              :d="d"
              :fill="j === s ? '#ccc' : '#ccc'"
            />
          </svg>
          <span v-else-if="s !== null" class="stroke-names">
            {{ item?.strokeNames?.[s] }}
          </span>
        </li>
      </ul>
    </div>
  </template>

  <!-- 最后一行田字格：与写字表一致（拼音格 + 4 范字 + 4 组词） -->
  <PinyinChart
    v-if="showPracticeRow"
    :showCount="false"
    :item="item"
    :grid-style="gridStyle"
  />
</template>

<style lang="scss" scoped>
/* 外框与版式5 的 .wrapper 一致：上/左/右 2px 实线，底边由下一行（PinyinChart）顶边补齐 */
.stroke-row {
  border: 2px solid var(--cb-line);
  border-bottom: 0;
  font-family: var(--hz-font);
  color: var(--ink);
}

/* 只补一组空行时它是卡片的最后一行，需要自行补齐底边 */
.stroke-row.standalone {
  border-bottom: 2px solid var(--cb-line);
}

.stroke-row ul {
  display: flex;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* 格宽 80px，与版式5 的 --grid-size 一致 */
.stroke-row li {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 2px;
  width: 80px;
  height: 80px;
  border-right: 2px solid var(--cb-line);
  overflow: hidden;
}

.stroke-row li:last-child {
  border-right: 0;
}

.grid-lines {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}

.grid-lines line {
  stroke: var(--cb-line-soft);
  stroke-width: 1.5;
  stroke-dasharray: 3 2;
}

.step {
  position: relative;
  z-index: 1;
  flex: 0 0 auto;
  display: block;
}

/* 文字笔画名称回退：小号字居中，一格多个时自动换行 */
.stroke-names {
  position: relative;
  z-index: 1;
  font-size: 12px;
  font-family: var(--ui-font);
  text-align: center;
  line-height: 1.4;
}

.wrapper .pinyin,
.stroke-count {
  color: #000;
}

.char.is-small {
  font-size: 24px;
}

/* .text-list {
  color: #ccc;
} */
</style>
