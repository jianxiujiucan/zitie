<script setup>
import { computed } from "vue";
import CharacterCard from "./CharacterCard.vue";

const props = defineProps({
  /** 年级册次名称，例如 “一年级上册”（数据已按册筛选，label 自带册次） */
  gradeLabel: { type: String, default: "" },
  /** 当前页序号，从 1 开始 */
  pageNumber: { type: Number, default: 1 },
  totalPages: { type: Number, default: 1 },
  /** 本页汉字，1~3 个；最后一页不足 3 个时不补空行 */
  items: { type: Array, default: () => [] },
  gridStyle: { type: String, default: "tian" },
  totalChars: { type: Number, default: 0 },
  /** 逐笔 SVG 路径表：{ 字: [path, …] }，未生成数据时为 null */
  strokeMap: { type: Object, default: null },
});

/** 页头标题 = 年级册次（如“一年级上册”）；数据已按册筛选，直接用 label */
const pageTitle = computed(() => props.gradeLabel);
</script>

<template>
  <section class="card-page">
    <header class="page-head">
      <h2 class="page-title">{{ pageTitle }}</h2>
      <div class="head-fields">
        <span>姓名：______________</span>
        <span>日期：______________</span>
      </div>
    </header>

    <div class="row-list">
      <CharacterCard
        v-for="item in items"
        :key="item.char"
        :item="item"
        :grid-style="gridStyle"
        :stroke-paths="strokeMap?.[item.char] ?? null"
      />
    </div>

    <footer class="page-foot">第 {{ pageNumber }} 页</footer>
  </section>
</template>

<style scoped>
/* 版式参照 design/html/index.html：720 宽、白底、行间 40px */
.card-page {
  position: relative;
  width: 760px;
  padding: 80px;
  height: 1032px;
}

.page-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 30px;
}

.page-title {
  margin: 0;
  font-size: 32px;
  font-family: "方正小标宋简体", "SimSun", "Songti SC", serif;
  color: var(--ink);
}

.head-fields {
  display: flex;
  gap: 12px;
  font-size: 16px;
  color: var(--ink);
}

/* 最后一行不需要底部间距 */
.row-list :deep(.wrapper:last-child) {
  margin-bottom: 0;
}

/* 页码：居中显示在页面底部，随卡片一起被截图导出 */
.page-foot {
  position: absolute;
  width: 100%;
  bottom: 30px;
  left: 0;
  margin-top: 20px;
  text-align: center;
  font-size: 16px;
  color: var(--text-default);
}
</style>
