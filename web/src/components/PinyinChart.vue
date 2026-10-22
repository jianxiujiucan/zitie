<script setup>
import { computed } from "vue";

/**
 * 拼音+汉字+组词：
 * 上排 1 行 × 8 列拼音格（四线三格，前 3 格示范拼音），
 * 下排 4 列米字格范字 + 4 列组词格（2 个词，一词一格一字）。
 */
const props = defineProps({
  /** 汉字数据对象 */
  item: { type: Object, default: null },
  /** 描红格线样式：米字格 mi（加对角虚线）/ 田字格 tian（只留十字线）/ 无格 none */
  gridStyle: { type: String, default: "tian" },
  /** 是否显示该字的笔画数 */
  showCount: { type: Boolean, default: true },
});

const hasGrid = computed(() => props.gridStyle !== "none");
const showDiagonal = computed(() => props.gridStyle === "mi");

/** 组词格：2 个词 × 2 字 = 4 格；词不足时留空 */
const wordChars = computed(() => {
  const words = props.item?.words ?? [];
  return [
    words[0]?.[0] ?? "",
    words[0]?.[1] ?? "",
    words[1]?.[0] ?? "",
    words[1]?.[1] ?? "",
  ];
});
</script>

<template>
  <article class="wrapper">
    <!-- 上排：拼音格（前 3 格示范拼音，其余空白供练习） -->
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
          <p
            class="char"
            :class="{ 'is-long': item?.pinyin?.length > 5 }"
            v-if="n <= 3"
          >
            {{ item?.pinyin ?? "" }}
          </p>
          <p
            v-if="n === 4 && item?.strokeCount && showCount"
            class="stroke-count"
          >
            共{{ item.strokeCount }}笔
          </p>
        </li>
      </ul>
    </div>

    <div class="box">
      <div class="content">
        <div class="text-list">
          <!-- 4 列米字格范字 -->
          <ul class="chars">
            <li v-for="n in 4" :key="n">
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
              <p
                class="character"
                v-if="n < 4"
                :class="{ 'is-small': item?.pinyin?.length > 5 }"
              >
                {{ item?.char ?? "" }}
              </p>
            </li>
          </ul>
          <!-- 4 列组词格：组两个词，一个格子放一个字 -->
          <ul class="words">
            <li v-for="(w, i) in wordChars" :key="i">
              <span
                class="bracket1"
                v-show="item?.char"
                v-if="i === 0 || i === 2"
                >(</span
              ><span
                class="bracket2"
                v-show="item?.char"
                v-if="i === 1 || i === 3"
                >)</span
              >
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
              <p class="character">{{ w }}</p>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </article>
</template>

<style>
/* 版式与配色参照 design/version5/theme.css；色值走 var()，配色方案切换对新版式同样生效 */
.wrapper {
  --grid-size: 80px;
  border: 2px solid var(--cb-line);
  border-bottom: 0;
  font-family: var(--hz-font);
  color: var(--ink);
}

/* ===== 上排拼音格：四线三格 ===== */
.pinyin {
  position: relative;
  height: 50px;
  font-family: var(--py-font);
}

.pinyin .char {
  position: relative;
  z-index: 1;
  margin: 0;
  font-size: 25px;
  width: var(--grid-size);
  letter-spacing: -1px;
  text-align: center;
  line-height: 44px;
  &.is-long {
    font-size: 24px;
  }
}

.pinyin ul {
  display: flex;
  margin: 0;
  padding: 0;
  list-style: none;
  height: 100%;
}

.pinyin li {
  width: var(--grid-size);
  border-right: solid 2px var(--cb-line);
}

.pinyin li:last-child {
  border: 0;
}

.py-lines {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}

.py-lines line {
  stroke: var(--cb-line-soft);
  stroke-width: 1.5;
  stroke-dasharray: 3 2;
}

/* ===== 下排字格 ===== */
.box {
  width: 100%;
}

.text-list {
  display: flex;
}

.text-list ul {
  display: flex;
  margin: 0;
  padding: 0;
  list-style: none;
}

.text-list li {
  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;
  width: var(--grid-size);
  height: var(--grid-size);
  border-top: 2px solid var(--cb-line);
  border-right: 2px solid var(--cb-line);
}

/* 设计稿仅 words 末格去右边框；chars 末格边框作为范字区与组词区的分隔线 */
.words li:last-child {
  border-right: 0;
}

.words li {
  position: relative;
}

.bracket1 {
  left: -6px;
}

.bracket1,
.bracket2 {
  position: absolute;
  z-index: 1;
  font-size: 28px;
  font-family: "KaiTi";
}

.bracket2 {
  right: -7px;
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
.stroke-count {
  position: relative;
  z-index: 1;
  font-size: 22px;
  line-height: 44px;
  margin: 0;
  text-align: center;
}

.character {
  position: relative;
  z-index: 1;
  margin: 0;
  font-size: 50px;
}

/* .wrapper {
  color: #ccc;
} */

.stroke-count {
  color: #000;
}
</style>
