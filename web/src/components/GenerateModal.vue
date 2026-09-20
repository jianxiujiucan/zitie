<script setup>
import { computed } from 'vue';

/** 批量生成时的进度弹窗：环形进度条 + 取消 */
const props = defineProps({
  title: { type: String, default: '正在生成图片' },
  done: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
});

const emit = defineEmits(['cancel']);

const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const percent = computed(() => (props.total ? Math.round((props.done / props.total) * 100) : 0));
const dash = computed(() => `${(percent.value / 100) * CIRCUMFERENCE} ${CIRCUMFERENCE}`);
</script>

<template>
  <Teleport to="body">
    <div class="modal-mask">
      <div class="modal-card" role="dialog" aria-label="生成进度">
        <h3 class="modal-title">{{ title }}</h3>

        <div class="ring-wrap">
          <svg class="ring" viewBox="0 0 120 120" width="140" height="140">
            <circle class="ring-bg" cx="60" cy="60" :r="RADIUS" />
            <circle
              class="ring-bar"
              cx="60"
              cy="60"
              :r="RADIUS"
              :stroke-dasharray="dash"
              transform="rotate(-90 60 60)"
            />
          </svg>
          <strong class="ring-percent">{{ percent }}%</strong>
        </div>

        <p class="modal-text">正在生成第 {{ done }} / {{ total }} 张图片……</p>
        <button class="btn danger" @click="emit('cancel')">取消</button>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.modal-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(35, 33, 31, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.modal-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 28px 36px;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 12px 40px rgba(35, 33, 31, 0.18);
}

.modal-title {
  margin: 0;
  font-size: 17px;
  color: var(--ink);
}

.ring-wrap {
  position: relative;
  width: 140px;
  height: 140px;
}

.ring {
  display: block;
}

.ring-bg,
.ring-bar {
  fill: none;
  stroke-width: 10;
}

.ring-bg {
  stroke: #eef1e6;
}

.ring-bar {
  stroke: var(--brand);
  stroke-linecap: round;
  transition: stroke-dasharray 0.2s ease;
}

.ring-percent {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26px;
  color: var(--ink);
}

.modal-text {
  margin: 0;
  font-size: 13px;
  color: var(--ink-soft);
}

/* 复用全局 .btn 风格（scoped 内自建，保持与 App.vue 一致） */
.btn {
  padding: 9px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  font-size: 14px;
  font-family: inherit;
  color: var(--ink);
  cursor: pointer;
}

.btn.danger {
  border-color: #e0b9a8;
  background: #fdf3ee;
  color: var(--warn);
}
</style>
