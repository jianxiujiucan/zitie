<script setup>
import { computed } from "vue";
import StrokeSteps from "./StrokeSteps.vue";

/**
 * 单个字帖行（版式2，参照 design/version2/index.html）：
 * 左列「拼音 + 米字格大字 + 结构」+ 右上「笔画数 | 部首 | 笔顺」+ 两行 10 列描红格
 * （首行 1-6 格范字、7-10 格组词拆字，次行隐形范字纯练习）。
 */
const props = defineProps({
  /** 汉字数据对象 */
  item: { type: Object, default: null },
  /** 描红格线样式：米字格 mi（加对角虚线）/ 田字格 tian（只留十字线）/ 无格 none */
  gridStyle: { type: String, default: "tian" },
  /** 该字的逐笔 SVG path 数组；无数据或笔画数不符时回退文字笔画名称 */
  strokePaths: { type: Array, default: null },
});

const hasGrid = computed(() => props.gridStyle !== "none");
const showDiagonal = computed(() => props.gridStyle === "mi");

/** 与版式1 一致：SVG 数据与笔画数一致才用图形笔顺，否则回退文字（不静默） */
const useStrokeSvg = computed(() => {
  if (!props.item || !props.strokePaths) return false;
  if (props.strokePaths.length !== props.item.strokeCount) {
    console.warn(
      `[笔顺图]「${props.item.char}」SVG 笔画数（${props.strokePaths.length}）与数据笔画数（${props.item.strokeCount}）不一致，回退文字显示`
    );
    return false;
  }
  return true;
});

/**
 * 笔顺格子尺寸：笔画越多格子越小，避免行内溢出
 * strokePaths.length ≤ 14 → 18px；15–17 → 16px；≥ 18 → 15px
 */
const strokeCellSize = computed(() => {
  const count = props.strokePaths?.length ?? 0;
  if (count <= 14) return 18;
  if (count <= 17) return 16;
  return 14;
});

/**
 * 描红格首行 10 格内容：1-6 格为当前汉字，7-10 格为组词拆字
 * （2 个词 × 2 字，与版式1/写字表同一取法；无字或词不足时留空）
 */
const firstRowTexts = computed(() => {
  if (!props.item) return Array(9).fill("");
  const words = props.item.words ?? [];
  return [
    ...Array(5).fill(props.item.char),
    words[0]?.[0] ?? "",
    words[0]?.[1] ?? "",
    words[1]?.[0] ?? "",
    words[1]?.[1] ?? "",
  ];
});
</script>

<template>
  <article class="wrapper">
    <div class="box">
      <!-- 左列：拼音 + 米字格大字 + 结构 -->
      <div class="text">
        <p class="pinyinText">{{ item?.pinyin ?? "" }}</p>
        <div class="text-main">
          <p>{{ item?.char ?? "" }}</p>
          <svg
            class="mi-lines"
            viewBox="0 0 72 72"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <line x1="0" y1="36" x2="72" y2="36" />
            <line x1="36" y1="0" x2="36" y2="72" />
            <line x1="0" y1="0" x2="72" y2="72" />
            <line x1="72" y1="0" x2="0" y2="72" />
          </svg>
        </div>
        <p class="structure">结构：{{ item?.structure || "—" }}</p>
      </div>

      <div class="content">
        <!-- 笔画数 | 部首 | 笔顺 -->
        <div class="detail">
          <div class="order">笔画数：{{ item?.strokeCount ?? "—" }}</div>

          <div class="order">
            <p>笔顺：</p>
            <template v-if="item">
              <StrokeSteps
                v-if="useStrokeSvg"
                :paths="strokePaths"
                :cell-gap="4"
                :cell-size="strokeCellSize"
              />
              <span v-else class="stroke-text">{{
                (item.strokeNames ?? []).join(" ")
              }}</span>
            </template>
          </div>
        </div>

        <!-- 2 行 × 10 列描红格：首行 1-6 格范字（opacity 0.3）、7-10 格组词拆字，次行隐形范字（opacity 0 纯练习行）；田字格去掉对角线，无格不渲染内部虚线 -->
        <div class="text-list">
          <ul v-for="row in 2" :key="row">
            <li v-for="n in 9" :key="n">
              <svg
                v-if="hasGrid"
                class="mi-lines"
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
              <p class="character">
                {{ row === 1 ? firstRowTexts[n - 1] : item?.char ?? "" }}
              </p>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </article>
</template>

<style scoped>
/* 版式与配色参照 design/version2/theme.css；色值走 var()，配色方案切换对新版式同样生效 */
.wrapper {
  --grid-size: 60px;
  display: flex;
  width: 100%;
  margin-bottom: 30px;
  border: 2px solid var(--cb-line);
  font-family: var(--hz-font);
  color: var(--ink);
}

.box {
  display: flex;
}

.text {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  width: 114px;
  flex-shrink: 0;
  font-size: 18px;
  border-right: 2px solid var(--cb-line);
}

.pinyinText {
  margin: 0 0 8px;
  font-family: var(--py-font);
}

.text-main {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  width: 80px;
  height: 80px;
  border: 1px solid var(--cb-line);
  font-size: 58px;
  text-indent: 1px;
}

.text-main p {
  position: relative;
  z-index: 1;
  margin: 0;
}

.structure {
  margin: 8px 0 0;
}

.content {
  flex: 1;
}

.detail {
  display: flex;
  align-items: center;
  height: 36px;
  line-height: 36px;
  font-size: 18px;
  border-bottom: 1px solid var(--cb-line);
}

.order {
  display: flex;
  align-items: center;
  padding: 0 10px;
}

.order:not(:last-child) {
  width: 120px;
  flex-shrink: 0;
  border-right: 1px solid var(--cb-line);
}

.order p {
  margin: 0;
}

/* 无 SVG 数据时的文字笔顺回退 */
.stroke-text {
  font-size: 14px;
}

.text-list {
  flex-wrap: wrap;
}

.text-list ul {
  display: flex;
  margin: 0;
  padding: 0;
  list-style: none;
}

.text-list li {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  width: var(--grid-size);
  height: var(--grid-size);
  border-top: 1px solid var(--cb-line);
  border-right: 1px solid var(--cb-line);
}
.text-list ul li:nth-child(6) {
  border-left: 1px solid var(--cb-line);
}

.text-list ul:nth-child(1) .character {
}

.text-list ul:nth-child(2) .character {
  opacity: 0;
}

.character {
  position: relative;
  z-index: 1;
  margin: 0;
  font-size: 42px;
  color: var(--trace-text);
}

.mi-lines {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}

.mi-lines line {
  stroke: var(--cb-line-soft);
  stroke-width: 1.5;
  stroke-dasharray: 3 2;
}
</style>
