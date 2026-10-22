<script setup>
import { computed } from "vue";
import CharacterCard from "./CharacterCard.vue";
import CharacterCardV2 from "./CharacterCardV2.vue";
import CharacterCardV3 from "./CharacterCardV3.vue";
import PinyinChart from "./PinyinChart.vue";
import StrokeOrderCard from "./StrokeOrderCard.vue";

/** 页面样式（版式）对应的卡片行组件 */
const CARD_COMPONENTS = {
  v1: CharacterCard,
  v2: CharacterCardV2,
  v3: CharacterCardV3,
  v5: PinyinChart,
  v6: StrokeOrderCard,
};

const props = defineProps({
  /** 年级册次名称，例如 “一年级上册”（数据已按册筛选，label 自带册次） */
  gradeLabel: { type: String, default: "" },
  /** 当前页序号，从 1 开始 */
  pageNumber: { type: Number, default: 1 },
  totalPages: { type: Number, default: 1 },
  /** 本页汉字，数量不超过当前版式每页上限；最后一页不足时不补空行 */
  items: { type: Array, default: () => [] },
  gridStyle: { type: String, default: "tian" },
  totalChars: { type: Number, default: 0 },
  /** 逐笔 SVG 路径表：{ 字: [path, …] }，未生成数据时为 null */
  strokeMap: { type: Object, default: null },
  /** 页面样式（版式）：v1 默认 / v2 / v3 / v5 / v6 笔顺表，对应 design/versionN 设计稿 */
  layout: { type: String, default: "v1" },
});

/** 页头标题 = 年级册次（如“一年级上册”）；数据已按册筛选，直接用 label */
const pageTitle = computed(() => props.gradeLabel);

const cardComponent = computed(
  () => CARD_COMPONENTS[props.layout] ?? CharacterCard
);
</script>

<template>
  <section class="card-page" :class="layout">
    <!-- 页头可通过 head 插槽整体替换（如写字表用 WriteTableHead），默认沿用字帖页头 -->
    <slot name="head" :title="pageTitle">
      <header class="page-head">
        <h2 class="page-title">{{ pageTitle }}</h2>
        <div class="head-fields">
          <span>姓名：______________</span>
          <span>日期：______________</span>
        </div>
      </header>
    </slot>

    <div class="row-list">
      <!-- key 用索引：写字表页会用空白占位行补满整页，占位行的 char 都是空串 -->
      <component
        :is="cardComponent"
        v-for="(item, i) in items"
        :key="i"
        :item="item"
        :grid-style="gridStyle"
        :stroke-paths="strokeMap?.[item.char] ?? null"
      />
    </div>
    <footer class="footer">
      <span class="logo">青柠书谱</span> &copy;版权所有，翻版必究
    </footer>
  </section>
</template>

<style lang="scss" scoped>
/* 版式参照 design/html/index.html：720 宽、白底、行间 40px */
.card-page {
  position: relative;
  padding: 50px 60px;
  height: 1100px;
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
  font-weight: normal;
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
  border-bottom: solid 2px var(--cb-line);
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

/* ===== 版式2 / 版式3 页级覆盖（页宽与留白取自 design/versionN/theme.css） =====
 * 设计稿无固定页高：还原 height 与页脚绝对定位，页脚随内容流 */
.card-page.v2 {
  width: 1138px;
  padding: 80px 50px;
  height: auto;
}

.card-page.v2 .head-fields {
  font-size: 24px;
}

.card-page.v3 {
  width: 1212px;
  padding: 80px 80px;
  height: auto;
}

/* 版式5 / 版式6（笔顺表）：行宽 8 列 × 80px + 边框 = 644px（design/version5/theme.css 的 --grid-size: 80px） */
.card-page.v5,
.card-page.v6 {
  width: 724px;
  padding: 30px 40px 20px;
  height: auto;
}

.card-page.v2 .page-title,
.card-page.v3 .page-title,
.card-page.v5 .page-title,
.card-page.v6 .page-title {
  font-size: 40px;
}

.card-page.v3 .head-fields {
  gap: 22px;
  font-size: 22px;
}

.card-page.v2 .page-foot,
.card-page.v3 .page-foot,
.card-page.v5 .page-foot,
.card-page.v6 .page-foot {
  position: static;
  width: auto;
  height: 40px;
  line-height: 40px;
  font-size: 24px;
}

.footer {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 10px 0;
  font-size: 14px;
  text-align: center;
  color: var(--trace-text);
  opacity: 0.6;
  .logo {
    font-size: 16px;
    font-family: "经典繁古印";
  }
}
</style>
