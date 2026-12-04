<script setup>
import { computed } from "vue";
import StrokeSteps from "./StrokeSteps.vue";

/**
 * 单个字帖行（版式参照 design/html/index.html）：
 * 左大字方框 + 右侧「笔顺 / 结构·部首·组词 / 拼音练习格」+ 两行 10 列田字格
 * （首行 1-6 格浅绿范字、7-10 格组词拆字，次行空白）。
 */
const props = defineProps({
  /** 汉字数据对象；为空时渲染无字空行（格线完整），保证每页排版一致 */
  item: { type: Object, default: null },
  /** 描红格线样式：米字格 mi（加对角虚线）/ 田字格 tian / 无格 none */
  gridStyle: { type: String, default: "tian" },
  /** 该字的逐笔 SVG path 数组（已烘焙 y 翻转）；无数据或笔画数不符时回退文字笔画名称 */
  strokePaths: { type: Array, default: null },
});

const hasGrid = computed(() => props.gridStyle !== "none");
const showDiagonal = computed(() => props.gridStyle === "mi");

/** 有 SVG 数据且与 cnchar 笔画数一致才用图形笔顺，否则回退文字（不大改、不静默） */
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
 * 描红格首行 10 格内容：1-6 格为当前汉字，7-10 格为组词拆字
 * （2 个词 × 2 字，与写字表组词格同一取法；无字或词不足时留空）
 */
const firstRowTexts = computed(() => {
  if (!props.item) return Array(10).fill("");
  const words = props.item.words ?? [];
  return [
    ...Array(6).fill(props.item.char),
    words[0]?.[0] ?? "",
    words[0]?.[1] ?? "",
    words[1]?.[0] ?? "",
    words[1]?.[1] ?? "",
  ];
});
</script>

<template>
  <article class="wrapper" :class="{ 'is-empty': !item }">
    <div class="box">
      <!-- 左列：楷体大字方框 -->
      <div class="mainText">{{ item?.char ?? "" }}</div>

      <div class="content">
        <div class="order">
          <template v-if="item">
            <span>笔顺：</span>
            <StrokeSteps
              v-if="useStrokeSvg"
              :paths="strokePaths"
              :cell-size="strokePaths?.length > 17 ? 19 : 22"
            />
            <ol v-else class="stroke-list">
              <li
                v-for="(name, i) in item.strokeNames ?? []"
                :key="i"
                class="stroke-chip"
              >
                <b>{{ i + 1 }}</b
                >{{ name }}
              </li>
            </ol>
          </template>
        </div>

        <div class="detail">
          <ul v-if="item">
            <li>
              笔画：<span>{{ item.strokeCount || "—" }}</span>
            </li>
            <li>
              结构：<span>{{ item.structure || "—" }}</span>
            </li>
            <li>
              部首：<span>{{ item.radical || "—" }}</span>
            </li>
            <li>
              组词：<span>{{
                item.words.length ? item.words.join("、") : "—"
              }}</span>
            </li>
          </ul>
        </div>

        <div class="pinyin">
          <ul>
            <li
              v-for="n in 7"
              :key="n"
              :style="{
                'font-size': item?.pinyin.length > 5 ? '19px' : '21px',
              }"
            >
              <span v-if="n === 1">{{ item?.pinyin ?? "" }}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>

    <!-- 2 行 × 10 列描红格：首行 1-6 格浅绿范字、7-10 格组词拆字，次行空白 -->
    <ul class="grid" :class="`grid-${gridStyle}`">
      <li v-for="i in 20" :key="i">
        <!-- 米字格：横竖中线 + 对角线全部由 SVG 虚线绘制（不用 li 伪元素） -->
        <svg
          v-if="showDiagonal"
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
        {{ i <= 10 ? firstRowTexts[i - 1] : "" }}
      </li>
    </ul>
  </article>
</template>

<style scoped>
/* 版式与配色 1:1 参照 design/html/index.html（--cb-line #7cab65 / --cb-line-soft #cde3c2） */
.wrapper {
  --grid-size: 62px;
  width: 620px;
  margin: 0 auto 50px;
  font-family: var(--hz-font);
  color: var(--ink);
  border: 0;
}

.box {
  display: flex;
  overflow: hidden;
}

.mainText {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  width: 126px;
  height: 126px;
  font-size: 88px;
  box-sizing: border-box;
  border: solid 2px var(--cb-line);
}

.content {
  flex: 1;
  border: solid 2px var(--cb-line);
  border-left: 0;
  overflow: hidden;
  font-size: 18px;
}

.order {
  display: flex;
  align-items: center;
  padding: 0 16px;
  height: 41px;
  border-bottom: solid 2px var(--cb-line);
  white-space: nowrap;
}

.detail {
  display: flex;
  align-items: center;
  padding: 10px 16px;

  height: 41px;
}

.detail ul {
  display: flex;
  gap: 20px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.detail li span {
  font-weight: 600;
  color: var(--brand);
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
  font-family: var(--ui-font);
  color: #4b463f;
}

.stroke-chip b {
  font-size: 10px;
  font-weight: 600;
  color: #a9a094;
}

/* 拼音行：左 demo 拼音 + 右 7 格练习格（竖实线分隔 + 两条横向 dotted 虚线） */
.pinyin {
  position: relative;
  display: flex;
  justify-content: space-between;
  height: 40px;
  font-family: var(--py-font);
  border-top: var(--cb-line) solid 2px;
}

.pinyin .demo {
  position: relative;
  z-index: 1;
  width: var(--grid-size);
  margin: 0;
  text-align: center;
  line-height: 34px;

  flex-shrink: 0;
  border-right: 2px solid var(--cb-line);
}

.pinyin ul {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(7, var(--grid-size));
  flex: 1;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pinyin ul li {
  width: var(--grid-size);
  /* height: 45px; */
  border-right: 2px solid var(--cb-line);
  box-sizing: border-box;
  font-size: 21px;
  letter-spacing: -1px;
  text-align: center;
  line-height: 35px;
}

.pinyin::before,
.pinyin::after {
  position: absolute;
  left: 0;
  width: 100%;
  border-bottom: dotted 1.5px var(--cb-line-soft);
  content: "";
}

.pinyin::before {
  top: 12px;
}

.pinyin::after {
  top: 25px;
}

/* 描红格：72×72 方框 + 十字 dotted 虚线（米字格再叠对角虚线 svg） */
.grid {
  display: flex;
  flex-wrap: wrap;
  margin: 0;
  padding: 0;
  list-style: none;
}

.grid li {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  width: var(--grid-size);
  height: var(--grid-size);
  border: solid 2px var(--cb-line);
  border-top: 0;
  border-right: 0;
  font-size: 42px;
  color: var(--cb-trace);
  box-sizing: border-box;
  text-indent: 2px;
}

.grid li::before,
.grid li::after {
  position: absolute;
  content: "";
}

.grid li::before {
  top: 50%;
  left: 0;
  width: calc(100% - 2px);
  border-bottom: dotted 1.5px var(--cb-line-soft);
}

.grid li::after {
  top: 0;
  left: 50%;
  height: calc(100% - 1px);
  border-left: dotted 1.5px var(--cb-line-soft);
}

/* 无格样式时只留外框线 */
.grid-none li::before,
.grid-none li::after {
  display: none;
}

/* 米字格：十字虚线改由 SVG 绘制，去掉伪元素 */
.grid-mi li::before,
.grid-mi li::after {
  display: none;
}

/* 每行最后一格补右边框（边框拼接：格线 = 左/下边框，末格补右） */
.grid li:nth-child(10n) {
  border-right: solid 2px var(--cb-line);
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

.row-list .wrapper:last-child {
  border: 0 !important;
}
</style>
