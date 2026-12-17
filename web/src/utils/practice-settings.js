import { reactive, watch } from "vue";
import {
  FONT_OPTIONS,
  GRID_STYLE_OPTIONS,
  IMAGE_FORMAT_OPTIONS,
  SCALE_OPTIONS,
  THEME_OPTIONS,
} from "./control-options.js";

const STORAGE_KEY = "zitie:practice-settings";
const DEFAULT_SETTINGS = {
  selection: "1-上册",
  layout: "v1",
  gridStyle: "tian",
  scale: 2,
  format: "png",
  theme: "default",
  hzFont: "kaiti",
};

const VALID_VALUES = {
  layout: new Set(["v1", "v2", "v3"]),
  gridStyle: new Set(GRID_STYLE_OPTIONS.map((option) => option.value)),
  scale: new Set(SCALE_OPTIONS.map((option) => option.value)),
  format: new Set(IMAGE_FORMAT_OPTIONS.map((option) => option.value)),
  theme: new Set(THEME_OPTIONS.map((option) => option.value)),
  hzFont: new Set(FONT_OPTIONS.map((option) => option.key)),
};

function isValidSetting(key, value) {
  if (key === "selection") return /^[1-6]-(上册|下册)$/.test(value);
  return VALID_VALUES[key]?.has(value) ?? false;
}

function loadSettings() {
  const settings = { ...DEFAULT_SETTINGS };
  if (typeof window === "undefined") return settings;

  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    for (const key of Object.keys(settings)) {
      if (isValidSetting(key, stored[key])) settings[key] = stored[key];
    }
  } catch {
    // 存储不可用或内容损坏时使用默认设置，不影响页面正常打开。
  }
  return settings;
}

/**
 * 三个练习页共用的一份设置。模块不会因路由组件销毁而重建，
 * 因而切换 Tab 不会丢失配色等选项；localStorage 同时负责刷新后的恢复。
 */
export const practiceSettings = reactive(loadSettings());

if (typeof window !== "undefined") {
  watch(
    () => practiceSettings.theme,
    (theme) => {
      document.documentElement.dataset.theme = theme;
    },
    { immediate: true }
  );

  watch(
    () => practiceSettings.hzFont,
    (fontKey) => {
      const option = FONT_OPTIONS.find((item) => item.key === fontKey);
      const fallback =
        '"KaiTi", "STKaiti", "Kaiti SC", "楷体", "Kaiti TC", serif';
      document.documentElement.style.setProperty(
        "--hz-font",
        option?.family ? `${option.family}, ${fallback}` : fallback
      );
    },
    { immediate: true }
  );

  watch(
    practiceSettings,
    (settings) => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      } catch {
        // 隐私模式等场景下仅保留当前会话内的共享状态。
      }
    },
    { deep: true }
  );
}
