<script setup>
import { ref, watch } from "vue";
import MenuPage from "./pages/MenuPage.vue";
import SheetPage from "./pages/SheetPage.vue";

const APP_TITLE = "小学汉字练习";

/**
 * 极简 hash 路由表：key 即 `#/key` 路径。
 * 以后新增页面时，在此注册组件与页面参数，
 * 并在 MenuPage.vue 的 MENU_ITEMS 里加一条菜单项即可。
 */
const PAGES = {
  zitie: {
    title: "字帖",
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
    component: SheetPage,
    props: {
      pageTitle: "小学汉字写字表生成器",
      pageSubtitle: "一至六年级生字写字表（每页 7 字大字格）",
      fileTag: "写字表",
      fixedLayout: "v5",
    },
  },
};

/** 当前路由：空 hash 或未知路径都回到菜单 */
function routeFromHash() {
  const key = window.location.hash.replace(/^#\/?/, "");
  return key in PAGES ? key : "menu";
}

const route = ref(routeFromHash());
window.addEventListener("hashchange", () => {
  route.value = routeFromHash();
});

/** 浏览器标签页标题跟随页面 */
watch(
  route,
  (r) => {
    document.title = r === "menu" ? APP_TITLE : `${PAGES[r].title} - ${APP_TITLE}`;
  },
  { immediate: true }
);
</script>

<template>
  <MenuPage v-if="route === 'menu'" />
  <component :is="PAGES[route].component" v-else v-bind="PAGES[route].props" />
</template>
