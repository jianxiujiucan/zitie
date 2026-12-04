<script setup>
import { computed } from "vue";
import StrokeSteps from "./StrokeSteps.vue";

/**
 * 单个字帖行（版式3，参照 design/version3/index.html）：
 * 左列米字格大字 + 中列「拼音 / 笔画 / 部首 / 结构」+ 右侧「笔顺 / 拼音练习条·组词 / 一行 8 列描红格」。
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
</script>

<template>
  <article class="wrapper">
    <div class="box">
      <!-- 左列：米字格大字 -->
      <div class="text">
        <div class="text-main">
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
          <p>{{ item?.char ?? "" }}</p>
        </div>
      </div>

      <div class="content">
        <!-- 中列：拼音 / 笔画 / 部首 / 结构 -->
        <div class="detail" v-if="false">
          <ul>
            <li>
              拼音：<span class="py">{{ item?.pinyin ?? "—" }}</span>
            </li>
            <li>
              笔画：<span>{{ item?.strokeCount ?? "—" }}</span>
            </li>
            <li>
              部首：<span>{{ item?.radical || "—" }}</span>
            </li>
            <li>
              结构：<span>{{ item?.structure || "—" }}</span>
            </li>
          </ul>
        </div>

        <div class="container">
          <!-- 笔顺 -->
          <div class="stroke">
            <p>笔顺：</p>
            <template v-if="item">
              <StrokeSteps
                v-if="useStrokeSvg"
                :paths="strokePaths"
                :cell-size="strokePaths.length > 17 ? 19 : 20"
                :cell-gap="6"
              />
              <span v-else class="stroke-text">{{
                (item.strokeNames ?? []).join(" ")
              }}</span>
            </template>
          </div>

          <!-- 拼音练习条 + 组词 -->
          <div class="detail-header">
            <div class="pinyin">
              <ul>
                <li v-for="n in 3" :key="n"></li>
              </ul>
              <p class="pinyin-text">{{ item?.pinyin ?? "" }}</p>
            </div>
            <div class="detail">
              <ul>
                <li>
                  笔画：<span>{{ item?.strokeCount ?? "—" }}</span>
                </li>
                <li>
                  结构：<span>{{ item?.structure || "—" }}</span>
                </li>
                <li>
                  组词：
                  <template v-if="item?.words?.length">
                    <span>{{
                      item.words.length ? item.words.join("、") : "—"
                    }}</span>
                  </template>
                  <span v-else>—</span>
                </li>
              </ul>

              <div class="words"></div>
            </div>
          </div>

          <!-- 1 行 × 8 列描红格：第 1、4 格浅范字，其余空白（按设计稿透明度规则） -->
          <div class="text-list">
            <ul>
              <li v-for="n in 9" :key="n">
                <svg
                  v-if="hasGrid"
                  class="mi-lines"
                  viewBox="0 0 72 72"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <line x1="0" y1="35" x2="72" y2="35" />
                  <line x1="36" y1="0" x2="36" y2="72" />
                  <template v-if="showDiagonal">
                    <line x1="0" y1="0" x2="72" y2="72" />
                    <line x1="72" y1="0" x2="0" y2="72" />
                  </template>
                </svg>
                <p class="character">{{ item?.char ?? "" }}</p>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </article>
</template>

<style scoped>
/* 版式与配色参照 design/version3/theme.css；色值走 var()，配色方案切换对新版式同样生效 */
.wrapper {
  --grid-size: 62px;
  --text-opacity: 0.26;
  --row-height: 31px;
  display: flex;
  width: 100%;
  margin-bottom: 24px;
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
  width: 124px;
  flex-shrink: 0;
  font-size: 14px;
  border-right: 2px solid var(--cb-line);
}

.text-main {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  width: 96px;
  height: 96px;
  border: 2px solid var(--cb-line);
  font-size: 72px;
}

.text-main p {
  position: relative;
  z-index: 1;
  margin: 0;
}

.content {
  display: flex;
  font-size: 16px;
}

.detail {
  display: flex;
  align-items: center;
  padding: 0 0 0 10px;
}

.detail ul {
  display: flex;
  margin: 0;
  padding: 0;
  list-style: none;
}

.detail li {
  margin: 0 8px;
}

.detail li:last-child {
  border-bottom: none;
}

.detail li span {
  color: var(--brand);
}

.detail li .py {
  font-family: var(--py-font);
  font-size: 16px;
}

.stroke {
  display: flex;
  align-items: center;
  padding: 0 16px;
  height: var(--row-height);
  font-size: 18px;
  border-bottom: 1px solid var(--cb-line);
}

.stroke p {
  margin: 0;
}

/* 无 SVG 数据时的文字笔顺回退 */
.stroke-text {
  font-size: 14px;
}

.detail-header {
  display: flex;
  align-items: center;

  border-bottom: 1px solid var(--cb-line);
}

/* 拼音练习条：3 格 + 两条横向虚线，首格叠加浅灰范音 */
.pinyin {
  position: relative;
  height: 34px;
  flex-shrink: 0;
  font-family: var(--py-font);
}

.pinyin::before,
.pinyin::after {
  position: absolute;
  left: 0;
  right: 0;
  width: 100%;
  border-top: 1px dashed var(--cb-line-soft);
  content: "";
}

.pinyin::before {
  top: 11px;
}

.pinyin::after {
  top: 22px;
}

.pinyin ul {
  display: flex;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pinyin li {
  width: var(--grid-size);
  border-right: 1px solid var(--cb-line) !important;
}

.pinyin-text {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  width: var(--grid-size);
  height: 43px;
  margin: 0;
  line-height: 30px;
  font-size: 19px;
  text-align: center;
  letter-spacing: -1px;
  color: var(--trace-text);
}

.words {
  margin: 0;
  padding-left: 20px;
}

.words span {
  margin: 0 5px;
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
  border-top: 0;
  border-right: 1px solid var(--cb-line);
}

.text-list li:last-child {
  border-right: none;
}

/* 范字透明度规则（按设计稿）：第 1、4 格浅显，其余格隐藏 */
.character {
  position: relative;
  z-index: 1;
  margin: 0;
  font-size: 48px;
  color: var(--trace-text);
}

.text-list li:nth-child(n + 2) .character {
  opacity: 0;
}

.text-list li:nth-child(4) .character {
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
