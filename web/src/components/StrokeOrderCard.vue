<script setup>
import { computed } from "vue";
import CharacterCardV5 from "./CharacterCardV5.vue";

/**
 * 笔顺表卡片（版式6）：每个字占两行田字格。
 * 第一行 8 格放逐笔笔顺（前 N-1 笔黑、第 N 笔红，与版式1 的 StrokeSteps 同一套数据）；
 * 笔画数超过 8 时每个格子并排放多步，保证每个字固定只占两行。
 * 第二行直接复用写字表的 CharacterCardV5（拼音格 + 4 范字 + 4 组词格），
 * 两个根节点的边框拼接沿用版式5 的规则（各自上/左/右 2px 实线，底边由下一行顶边补齐）。
 */
const props = defineProps({
  /** 汉字数据对象；空字（占位行）时两行都只渲染格子 */
  item: { type: Object, default: null },
  /** 描红格线样式：米字格 mi（加对角虚线）/ 田字格 tian（只留十字线）/ 无格 none */
  gridStyle: { type: String, default: "tian" },
  /** 该字的逐笔 SVG path 数组（已烘焙 y 翻转）；无数据或笔画数不符时回退文字笔画名称 */
  strokePaths: { type: Array, default: null },
});

/** 每行格数：与写字表版式5 的列数一致 */
const CELLS_PER_ROW = 8;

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

/** 每格步数：笔画数超过一行格数时每格并排多步（如 12 画 → 每格 2 步） */
const stepsPerCell = computed(() =>
  Math.max(1, Math.ceil((props.strokePaths?.length ?? 0) / CELLS_PER_ROW))
);

/** 格内步图尺寸：1 步时放大（与范字视觉大小相当），多步时按每格步数均分格宽 */
const stepSize = computed(() =>
  stepsPerCell.value === 1 ? 56 : Math.floor(70 / stepsPerCell.value)
);

/** 第 cell 格（0 起）内的步序号数组：每格 2 步时第 1 格为 [0, 1]、第 2 格为 [2, 3] */
function stepsOfCell(cell) {
  const total = props.strokePaths?.length ?? 0;
  const start = cell * stepsPerCell.value;
  const end = Math.min(start + stepsPerCell.value, total);
  return Array.from({ length: Math.max(0, end - start) }, (_, i) => start + i);
}

/** 文字回退时每格的笔画名称数（同样按 8 格均摊） */
const namesPerCell = computed(() =>
  Math.max(1, Math.ceil((props.item?.strokeNames?.length ?? 0) / CELLS_PER_ROW))
);

/** 第 cell 格（0 起）内的笔画名称 */
function namesOfCell(cell) {
  const names = props.item?.strokeNames ?? [];
  return names.slice(
    cell * namesPerCell.value,
    (cell + 1) * namesPerCell.value
  );
}
</script>

<template>
  <!-- 第一行田字格：逐笔笔顺 -->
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
        <li v-for="n in 8" :key="n">
          <p style="color: #000" class="char" v-if="n <= 1">
            {{ item?.pinyin ?? "" }}
          </p>
          <!-- 字表未收录的字 strokeCount 为 0，留空不显示 -->
          <p v-if="n === 2 && item?.strokeCount" class="stroke-count">
            共{{ item.strokeCount }}笔
          </p>
        </li>
      </ul>
    </div>
  </article>
  <div class="stroke-row">
    <ul>
      <li>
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
      <li v-for="i in 7" :key="i">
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
        <template v-if="useStrokeSvg">
          <svg
            v-for="s in stepsOfCell(i - 1)"
            :key="s"
            class="step"
            viewBox="0 0 1024 1024"
            :width="stepSize"
            :height="stepSize"
            aria-hidden="true"
          >
            <path
              v-for="(d, j) in strokePaths.slice(0, s + 1)"
              :key="j"
              :d="d"
              :fill="j === s ? '#ccc' : '#ccc'"
            />
          </svg>
        </template>
        <span v-else-if="item?.strokeNames?.length" class="stroke-names">
          {{ namesOfCell(i - 1).join(" ") }}
        </span>
      </li>
    </ul>
  </div>

  <!-- 第二行田字格：与写字表一致（拼音格 + 4 范字 + 4 组词） -->
  <CharacterCardV5 :item="item" :grid-style="gridStyle" />
</template>

<style scoped>
/* 外框与版式5 的 .wrapper 一致：上/左/右 2px 实线，底边由下一行（CharacterCardV5）顶边补齐 */
.stroke-row {
  border: 2px solid var(--cb-line);
  border-bottom: 0;
  font-family: var(--hz-font);
  color: var(--ink);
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

/* .text-list {
  color: #ccc;
} */
</style>
