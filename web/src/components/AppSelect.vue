<script setup>
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  useId,
  watch,
} from "vue";

const props = defineProps({
  modelValue: { type: [String, Number], default: "" },
  options: { type: Array, default: () => [] },
  optionValue: { type: String, default: "value" },
  optionLabel: { type: String, default: "label" },
  disabled: { type: Boolean, default: false },
  ariaLabel: { type: String, default: "请选择" },
});

const emit = defineEmits(["update:modelValue", "change"]);
const root = ref(null);
const trigger = ref(null);
const isOpen = ref(false);
const activeIndex = ref(-1);
const listId = `app-select-${useId()}`;

const normalizedOptions = computed(() =>
  props.options.map((option) => {
    if (option !== null && typeof option === "object") {
      return {
        value: option[props.optionValue],
        label: String(option[props.optionLabel]),
      };
    }
    return { value: option, label: String(option) };
  })
);

const selectedIndex = computed(() =>
  normalizedOptions.value.findIndex((option) =>
    Object.is(option.value, props.modelValue)
  )
);
const selectedLabel = computed(
  () => normalizedOptions.value[selectedIndex.value]?.label ?? ""
);
const activeOptionId = computed(() =>
  isOpen.value && activeIndex.value >= 0
    ? `${listId}-option-${activeIndex.value}`
    : undefined
);

watch(
  selectedIndex,
  (index) => {
    activeIndex.value = index;
  },
  { immediate: true }
);

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) isOpen.value = false;
  }
);

function scrollActiveOption() {
  nextTick(() => {
    root.value
      ?.querySelector(".app-select-option.active")
      ?.scrollIntoView({ block: "nearest" });
  });
}

function openDropdown() {
  if (props.disabled || !normalizedOptions.value.length) return;
  activeIndex.value = Math.max(selectedIndex.value, 0);
  isOpen.value = true;
  scrollActiveOption();
}

function closeDropdown() {
  isOpen.value = false;
}

function toggleDropdown() {
  if (isOpen.value) closeDropdown();
  else openDropdown();
}

function chooseOption(option) {
  if (props.disabled) return;
  emit("update:modelValue", option.value);
  emit("change", option.value);
  closeDropdown();
  nextTick(() => trigger.value?.focus());
}

function moveActiveOption(step) {
  if (!isOpen.value) {
    openDropdown();
    return;
  }
  const count = normalizedOptions.value.length;
  activeIndex.value = (activeIndex.value + step + count) % count;
  scrollActiveOption();
}

function handleTriggerKeydown(event) {
  if (event.key === "ArrowDown") {
    event.preventDefault();
    moveActiveOption(1);
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    moveActiveOption(-1);
  } else if (event.key === "Escape" && isOpen.value) {
    event.preventDefault();
    closeDropdown();
  } else if (event.key === "Enter" && isOpen.value) {
    event.preventDefault();
    const option = normalizedOptions.value[activeIndex.value];
    if (option) chooseOption(option);
  } else if (event.key === "Tab") {
    closeDropdown();
  }
}

function handleDocumentPointerdown(event) {
  if (isOpen.value && !root.value?.contains(event.target)) {
    closeDropdown();
  }
}

onMounted(() => {
  document.addEventListener("pointerdown", handleDocumentPointerdown);
});

onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", handleDocumentPointerdown);
});
</script>

<template>
  <div ref="root" class="app-select" :class="{ open: isOpen }">
    <button
      ref="trigger"
      type="button"
      class="app-select-trigger"
      role="combobox"
      :aria-label="ariaLabel"
      :aria-controls="listId"
      :aria-expanded="isOpen"
      :aria-activedescendant="activeOptionId"
      aria-haspopup="listbox"
      :disabled="disabled"
      @click="toggleDropdown"
      @keydown="handleTriggerKeydown"
    >
      <span class="app-select-value">{{ selectedLabel }}</span>
      <svg
        class="app-select-arrow"
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="m4 6 4 4 4-4"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>

    <ul
      v-show="isOpen"
      :id="listId"
      class="app-select-dropdown"
      role="listbox"
      :aria-label="ariaLabel"
    >
      <li
        v-for="(option, index) in normalizedOptions"
        :id="`${listId}-option-${index}`"
        :key="`${option.value}-${index}`"
        class="app-select-option"
        :class="{
          active: activeIndex === index,
          selected: selectedIndex === index,
        }"
        role="option"
        :aria-selected="selectedIndex === index"
        @mousedown.prevent.stop
        @mouseenter="activeIndex = index"
        @click.prevent.stop="chooseOption(option)"
      >
        <span>{{ option.label }}</span>
        <span
          v-if="selectedIndex === index"
          class="app-select-check"
          aria-hidden="true"
        >
          ✓
        </span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.app-select {
  position: relative;
  display: block;
}

.app-select-trigger {
  position: relative;
  width: 100%;
  min-height: 36px;
  display: flex;
  align-items: center;
  padding: 8px 32px 8px 10px;
  border: 1px solid #dfe5e0;
  border-radius: 8px;
  background: #fff;
  color: var(--ink);
  font: inherit;
  font-size: 14px;
  line-height: 1.35;
  text-align: left;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.app-select-trigger:hover:not(:disabled),
.app-select.open .app-select-trigger {
  border-color: var(--brand);
}

.app-select-trigger:focus-visible {
  outline: none;
  border-color: var(--brand);
  box-shadow: 0 0 0 3px var(--brand-soft);
}

.app-select-trigger:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.app-select-value {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-select-arrow {
  position: absolute;
  top: 50%;
  right: 10px;
  flex: 0 0 auto;
  color: #7d877f;
  pointer-events: none;
  transform: translateY(-50%);
  transition: transform 0.15s ease;
}

.app-select.open .app-select-arrow {
  transform: translateY(-50%) rotate(180deg);
}

.app-select-dropdown {
  position: absolute;
  z-index: 100;
  top: calc(100% + 6px);
  right: 0;
  left: 0;
  max-height: 224px;
  overflow-y: auto;
  margin: 0;
  padding: 5px;
  border: 1px solid #dfe5e0;
  border-radius: 9px;
  background: #fff;
  box-shadow: 0 10px 28px rgba(36, 50, 40, 0.14);
  list-style: none;
}

.app-select-option {
  min-height: 34px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 7px 9px;
  border-radius: 6px;
  color: var(--ink);
  font-size: 13px;
  cursor: pointer;
  user-select: none;
}

.app-select-option.active {
  background: var(--cb-hover);
}

.app-select-option.selected {
  color: var(--brand-strong);
  font-weight: 600;
}

.app-select-check {
  flex: 0 0 auto;
  color: var(--brand);
}
</style>
