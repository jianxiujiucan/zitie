<script setup>
/**
 * 菜单项配置：以后新增功能页时，在此数组加一条，
 * 并在 App.vue 的 PAGES 里注册对应路由组件即可。
 */
const MENU_ITEMS = [
  {
    key: "zitie",
    title: "字帖",
    icon: "帖",
    desc: "生字临摹字帖：拼音、笔顺、组词、部首，四种版式可选",
  },
  {
    key: "xiezibiao",
    title: "写字表",
    icon: "写",
    desc: "生字写字表：版式大字格，每页 7 字，适合课堂书写练习",
  },
  {
    key: "bishunbiao",
    title: "笔顺表",
    icon: "顺",
    desc: "生字笔顺表：每个字占两行田字格，上行逐笔笔顺、下行临摹练习，每页 4 字",
  },
];
</script>

<template>
  <div class="menu">
    <header class="menu-head">
      <h1>小学汉字练习</h1>
      <p>统编版语文一至六年级生字 · 请选择要生成的练习类型</p>
    </header>

    <nav class="menu-list">
      <a
        v-for="item in MENU_ITEMS"
        :key="item.key"
        class="menu-card"
        :href="`#/${item.key}`"
      >
        <span class="menu-icon" aria-hidden="true">{{ item.icon }}</span>
        <span class="menu-text">
          <span class="menu-title">{{ item.title }}</span>
          <span class="menu-desc">{{ item.desc }}</span>
        </span>
        <span class="menu-arrow" aria-hidden="true">→</span>
      </a>
    </nav>

    <footer class="menu-foot">
      <p>生字表来源：统编版（人教版）小学语文 12 册</p>
    </footer>
  </div>
</template>

<style scoped>
.menu {
  min-height: 100vh;
  padding: 24px 20px 48px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 28px;
}

.menu-head {
  text-align: center;
}

.menu-head h1 {
  margin: 0;
  font-size: 30px;
  letter-spacing: 0.08em;
  color: #2b2925;
}

.menu-head p {
  margin: 10px 0 0;
  font-size: 14px;
  color: var(--ink-soft);
}

.menu-list {
  width: 100%;
  max-width: 560px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.menu-card {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 22px 24px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: var(--card);
  text-decoration: none;
  color: var(--ink);
  transition: all 0.15s ease;
}

.menu-card:hover {
  border-color: var(--brand);
  background: var(--cb-hover);
  transform: translateY(-2px);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.06);
}

.menu-icon {
  flex: 0 0 auto;
  width: 56px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  background: var(--brand-soft);
  color: var(--brand);
  font-size: 28px;
  font-family: var(--hz-font);
}

.menu-text {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.menu-title {
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.menu-desc {
  font-size: 13px;
  color: var(--ink-soft);
  line-height: 1.6;
}

.menu-arrow {
  flex: 0 0 auto;
  font-size: 18px;
  color: var(--ink-soft);
  transition: transform 0.15s ease;
}

.menu-card:hover .menu-arrow {
  transform: translateX(4px);
  color: var(--brand);
}

.menu-foot {
  font-size: 12px;
  color: #9c9384;
}

.menu-foot p {
  margin: 0;
}
</style>
