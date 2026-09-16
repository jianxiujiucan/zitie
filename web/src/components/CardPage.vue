<script setup>
import CharacterCard from './CharacterCard.vue';

defineProps({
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
</script>

<template>
  <section class="card-page">
    <header class="page-head">
      <div class="head-left">
        <h2 class="page-title">{{ gradeLabel }}汉字卡片</h2>
        <p class="page-sub">拼音 · 笔划 · 笔画数 · 组词 · 结构 · 部首</p>
      </div>
      <div class="head-right">
        <span class="page-index">第 {{ pageNumber }} / {{ totalPages }} 页</span>
        <span v-if="totalChars" class="page-count">共 {{ totalChars }} 个生字</span>
      </div>
    </header>

    <div class="card-row">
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
.card-page {
  width: 1080px;
  padding: 26px 30px 30px;
  border: 1px solid #e0d9cc;
  border-radius: 18px;
  background: #ffffff;
}

.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  padding-bottom: 12px;
  margin-bottom: 18px;
  border-bottom: 2px solid #ead9c0;
}

.page-title {
  margin: 0;
  font-size: 24px;
  letter-spacing: 0.06em;
  color: #33302b;
}

.page-sub {
  margin: 4px 0 0;
  font-size: 12px;
  letter-spacing: 0.16em;
  color: #a08a6c;
}

.head-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  font-size: 13px;
  color: #8d8475;
}

.card-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 18px;
}
</style>
