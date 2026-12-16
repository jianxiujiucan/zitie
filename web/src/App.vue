<script setup>
import { ref, watch } from "vue";
import SheetPage from "./pages/SheetPage.vue";
import WritingTablePage from "./pages/WritingTablePage.vue";
import StrokeTablePage from "./pages/StrokeTablePage.vue";

const APP_TITLE = "小学汉字练习";

/**
 * 极简 hash 路由表：key 即 `#/key` 路径。
 * 以后新增页面时，在此注册组件与页面参数，
 * 顶部导航直接使用这份配置生成。
 */
const PAGES = {
  zitie: {
    title: "字帖",
    icon: "帖",
    component: SheetPage,
    props: {
      pageTitle: "小学汉字字帖生成器",
      pageSubtitle:
        "一至六年级生字（拼音 / 笔划 / 笔画数 / 组词 / 结构 / 部首）",
      fileTag: "生字",
    },
  },
  xiezibiao: {
    title: "写字表",
    icon: "写",
    component: WritingTablePage,
    props: {},
  },
  bishunbiao: {
    title: "笔顺表",
    icon: "顺",
    component: StrokeTablePage,
    props: {},
  },
};

/** 当前路由：空 hash 或未知路径都进入默认的字帖页 */
function routeFromHash() {
  const key = window.location.hash.replace(/^#\/?/, "");
  return key in PAGES ? key : "zitie";
}

const route = ref(routeFromHash());
window.addEventListener("hashchange", () => {
  route.value = routeFromHash();
});

/** 浏览器标签页标题跟随页面 */
watch(
  route,
  (r) => {
    document.title = `${PAGES[r].title} - ${APP_TITLE}`;
  },
  { immediate: true }
);
</script>

<template>
  <div class="admin-shell">
    <header class="admin-header">
      <a class="admin-brand" href="#/zitie" aria-label="小学汉字练习首页">
        <span class="admin-logo" aria-hidden="true">汉</span>
        <span class="admin-brand-text">
          <strong>{{ APP_TITLE }}</strong>
          <small>练习生成工具台</small>
        </span>
      </a>

      <nav class="admin-nav" aria-label="练习类型">
        <a
          v-for="(page, key) in PAGES"
          :key="key"
          class="admin-nav-item"
          :class="{ active: route === key }"
          :href="`#/${key}`"
          :aria-current="route === key ? 'page' : undefined"
        >
          <span class="admin-nav-icon" aria-hidden="true">{{ page.icon }}</span>
          {{ page.title }}
        </a>
      </nav>

      <span class="admin-header-tag">一至六年级</span>
    </header>

    <component
      :is="PAGES[route].component"
      :key="route"
      v-bind="PAGES[route].props"
    />
  </div>
</template>

<style scoped>
.admin-shell {
  height: 100vh;
  overflow: hidden;
  background: #f4f6f8;
}

.admin-header {
  position: relative;
  z-index: 20;
  height: 68px;
  display: flex;
  align-items: center;
  gap: 42px;
  padding: 0 28px;
  border-bottom: 1px solid #e5e9ec;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 1px 5px rgba(31, 45, 38, 0.04);
}

.admin-brand {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 11px;
  color: var(--ink);
  text-decoration: none;
}

.admin-logo {
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  background: var(--brand);
  color: #fff;
  font-family: var(--hz-font);
  font-size: 23px;
  box-shadow: 0 4px 10px rgba(65, 105, 52, 0.16);
}

.admin-brand-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.admin-brand-text strong {
  font-size: 17px;
  letter-spacing: 0.06em;
}

.admin-brand-text small {
  color: #8a938d;
  font-size: 11px;
  letter-spacing: 0.08em;
}

.admin-nav {
  align-self: stretch;
  display: flex;
  align-items: stretch;
  gap: 8px;
}

.admin-nav-item {
  position: relative;
  min-width: 108px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 18px;
  color: #68716b;
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;
  transition: color 0.15s ease, background 0.15s ease;
}

.admin-nav-item::after {
  content: "";
  position: absolute;
  right: 18px;
  bottom: 0;
  left: 18px;
  height: 3px;
  border-radius: 3px 3px 0 0;
  background: transparent;
}

.admin-nav-item:hover {
  background: var(--cb-hover);
  color: var(--brand-strong);
}

.admin-nav-item.active {
  color: var(--brand-strong);
  font-weight: 600;
}

.admin-nav-item.active::after {
  background: var(--brand);
}

.admin-nav-icon {
  width: 25px;
  height: 25px;
  display: grid;
  place-items: center;
  border-radius: 7px;
  background: #f0f3f1;
  font-family: var(--hz-font);
  font-size: 15px;
}

.admin-nav-item.active .admin-nav-icon {
  background: var(--brand-soft);
}

.admin-header-tag {
  margin-left: auto;
  padding: 6px 11px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--cb-hover);
  color: var(--brand-strong);
  font-size: 12px;
  white-space: nowrap;
}

@media (max-width: 820px) {
  .admin-shell {
    height: auto;
    min-height: 100vh;
    overflow: visible;
  }

  .admin-header {
    position: sticky;
    top: 0;
    height: auto;
    min-height: 62px;
    flex-wrap: wrap;
    gap: 0;
    padding: 10px 16px 0;
  }

  .admin-brand {
    padding-bottom: 10px;
  }

  .admin-brand-text small,
  .admin-header-tag {
    display: none;
  }

  .admin-nav {
    order: 3;
    width: 100%;
    height: 48px;
    justify-content: space-around;
  }

  .admin-nav-item {
    min-width: 0;
    flex: 1;
    padding: 0 8px;
  }
}
</style>
