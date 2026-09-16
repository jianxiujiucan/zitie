<script setup>
import { computed } from 'vue';
import CharacterCard from './CharacterCard.vue';

const props = defineProps({
  /** 年级名称，例如 “一年级” */
  gradeLabel: { type: String, default: '' },
  /** 当前页序号，从 1 开始 */
  pageNumber: { type: Number, default: 1 },
  totalPages: { type: Number, default: 1 },
  /** 固定三个汉字，不足补 null，保证每张图排版一致 */
  items: { type: Array, default: () => [] },
  gridStyle: { type: String, default: 'mi' },
  totalChars: { type: Number, default: 0 },
  /** 逐笔 SVG 路径表：{ 字: [path, …] }，未生成数据时为 null */
  strokeMap: { type: Object, default: null },
});

/** 页头标题 = 年级 + 本页首字的册次（如“一年级下册”）；数据按册排序，极少跨页 */
const pageTitle = computed(() => {
  const volume = props.items.find(Boolean)?.volume ?? '';
  return `${props.gradeLabel}${volume}`;
});
</script>

<template>
  <section class="card-page">
    <header class="page-head">
      <h2 class="page-title">{{ pageTitle }}</h2>
      <div class="head-fields">
        <span class="head-field">姓名：<i class="blank-line"></i></span>
        <span class="head-field">日期：<i class="blank-line"></i></span>
      </div>
    </header>

    <div class="row-list">
      <CharacterCard
        v-for="(item, i) in items"
        :key="item?.char ?? `slot-${i}`"
        :item="item"
        :grid-style="gridStyle"
        :stroke-paths="item ? strokeMap?.[item.char] ?? null : null"
      />
    </div>
  </section>
</template>

<style scoped>
/* A4 纵向比例：210:297，1080 宽对应约 1528 高 */
.card-page {
  width: 1080px;
  height: 1528px;
  padding: 40px 40px 44px;
  background: #ffffff;
  display: flex;
  flex-direction: column;
}

.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  padding: 0 4px;
  margin-bottom: 30px;
}

.page-title {
  margin: 0;
  font-family: 'SimSun', 'Songti SC', serif;
  font-size: 38px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--ink);
}

.head-fields {
  display: flex;
  gap: 34px;
  padding-bottom: 6px;
}

.head-field {
  display: inline-flex;
  align-items: flex-end;
  font-size: 16px;
  color: var(--ink);
}

.blank-line {
  display: inline-block;
  width: 130px;
  border-bottom: 1px solid #9a948a;
}

.row-list {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
</style>
