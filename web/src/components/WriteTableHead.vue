<script setup>
/**
 * 写字表专用页头：与字帖页头（CardPage 内置）相互独立，
 * 需要调整写字表页头样式时只改这里，不影响字帖。
 *
 * 初始样式与 CardPage 默认页头在版式5 下的渲染一致
 * （标题 40px 方正小标宋、右侧姓名/日期填写栏）。
 */
defineProps({
  /** 页头标题：课名（如“小蝌蚪找妈妈”） */
  title: { type: String, default: "" },
});
</script>

<template>
  <header class="page-head">
    <h2 class="page-title">{{ title }}</h2>
  </header>
</template>

<style scoped>
.page-head {
  display: flex;
  justify-content: center;
  margin-bottom: 10px;
}

.page-title {
  margin: 0;
  font-size: 40px;
  font-family: var(--hz-font);
  color: var(--ink);
  font-weight: normal;
}

.head-fields {
  display: flex;
  gap: 12px;
  font-size: 16px;
  color: var(--ink);
}
</style>
