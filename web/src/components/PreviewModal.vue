<script setup>
/**
 * 当前页 A4 预览弹窗：
 * 弹窗高 90vh；图片区为弹窗高度的 90%，按 A4 纵向比例（210:297）展示当前页截图，
 * 外边框用于标示图片的实际范围。截图比例与 A4 不一致时保持原比例完整显示（不拉伸裁剪）。
 */
defineProps({
  /** 当前页截图的 blob: URL；空串表示截图生成中 */
  imageUrl: { type: String, default: "" },
});

const emit = defineEmits(["close"]);
</script>

<template>
  <Teleport to="body">
    <div class="preview-mask" @click.self="emit('close')">
      <div class="preview-card" role="dialog" aria-label="预览当前页">
        <button
          class="preview-close"
          aria-label="关闭预览"
          @click="emit('close')"
        >
          ×
        </button>
        <div class="a4-frame">
          <img v-if="imageUrl" :src="imageUrl" alt="当前页预览" />
          <span v-else class="preview-loading">正在生成预览……</span>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
/* 遮罩与 GenerateModal 一致 */
.preview-mask {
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

/* 弹窗：高 90vh，宽度由图片区（A4 比例）撑开 */
.preview-card {
  position: relative;
  height: 90vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 28px;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 12px 40px rgba(35, 33, 31, 0.18);
}

/* 图片区：弹窗高度的 90%，A4 纵向比例 210:297；外边框标示图片实际范围 */
.a4-frame {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 90%;
  aspect-ratio: 210 / 297;
  border: 1px solid #999;
  box-sizing: border-box;
  background: #fff;
}

/* 截图按原比例完整放进 A4 框，不变形 */
.a4-frame img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.preview-loading {
  font-size: 14px;
  color: var(--ink-soft);
}

.preview-close {
  position: absolute;
  top: 8px;
  right: 12px;
  padding: 2px 10px;
  border: 0;
  background: transparent;
  font-size: 26px;
  line-height: 1;
  color: var(--ink-soft);
  cursor: pointer;
}

.preview-close:hover {
  color: var(--ink);
}
</style>
