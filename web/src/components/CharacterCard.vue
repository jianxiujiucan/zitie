<script setup>
import { computed } from 'vue';
import PinyinLines from './PinyinLines.vue';
import StrokeSteps from './StrokeSteps.vue';

const props = defineProps({
  /** 汉字数据对象；为空时渲染占位卡片，保证每页排版一致 */
  item: { type: Object, default: null },
  /** 米字格 mi / 田字格 tian / 无格 none */
  gridStyle: { type: String, default: 'mi' },
  /** 该字的逐笔 SVG path 数组（已烘焙 y 翻转）；无数据或笔画数不符时回退文字笔画名称 */
  strokePaths: { type: Array, default: null },
});

const hasGrid = computed(() => props.gridStyle !== 'none');
const showDiagonal = computed(() => props.gridStyle === 'mi');

/** 有 SVG 数据且与 cnchar 笔画数一致才用图形笔顺，否则回退文字（不大改、不静默） */
const useStrokeSvg = computed(() => {
  if (!props.item || !props.strokePaths) return false;
  if (props.strokePaths.length !== props.item.strokeCount) {
    console.warn(
      `[笔顺图]「${props.item.char}」SVG 笔画数（${props.strokePaths.length}）与数据笔画数（${props.item.strokeCount}）不一致，回退文字显示`,
    );
    return false;
  }
  return true;
});
</script>

<template>
  <article class="character-card" :class="{ 'is-empty': !item }">
    <template v-if="item">
      <header class="card-pinyin">
        <PinyinLines :text="item.pinyin" :row-height="26" />
        <p v-if="item.pinyinAll && item.pinyinAll.length > 1" class="pinyin-all">
          多音字：{{ item.pinyinAll.join(' / ') }}
        </p>
      </header>

      <div class="card-core">
        <div class="char-grid" :class="`grid-${gridStyle}`">
          <svg v-if="hasGrid" class="grid-svg" viewBox="0 0 200 200" width="200" height="200">
            <rect x="0.5" y="0.5" width="199" height="199" fill="none" stroke="#d96a6a" stroke-width="2" />
            <line x1="0" y1="100" x2="200" y2="100" stroke="#e7a6a6" stroke-width="1.5" stroke-dasharray="7 6" />
            <line x1="100" y1="0" x2="100" y2="200" stroke="#e7a6a6" stroke-width="1.5" stroke-dasharray="7 6" />
            <template v-if="showDiagonal">
              <line x1="0" y1="0" x2="200" y2="200" stroke="#f0c8c8" stroke-width="1.5" stroke-dasharray="7 6" />
              <line x1="200" y1="0" x2="0" y2="200" stroke="#f0c8c8" stroke-width="1.5" stroke-dasharray="7 6" />
            </template>
          </svg>
          <span class="char-glyph">{{ item.char }}</span>
        </div>

        <dl class="char-meta">
          <div class="meta-row">
            <dt>笔画数</dt>
            <dd>{{ item.strokeCount }} 画</dd>
          </div>
          <div class="meta-row">
            <dt>部首</dt>
            <dd>
              {{ item.radical || '—' }}
              <small v-if="item.radicalCount">（{{ item.radicalCount }} 画）</small>
            </dd>
          </div>
          <div class="meta-row">
            <dt>结构</dt>
            <dd>{{ item.structure || '—' }}</dd>
          </div>
        </dl>
      </div>

      <section class="card-block">
        <h3 class="block-title">笔划（笔顺）</h3>
        <StrokeSteps v-if="useStrokeSvg" :paths="strokePaths" />
        <ol v-else class="stroke-list">
          <li v-for="(name, i) in item.strokeNames" :key="i" class="stroke-chip">
            <b>{{ i + 1 }}</b>{{ name }}
          </li>
        </ol>
      </section>

      <section class="card-block">
        <h3 class="block-title">组词</h3>
        <ul class="word-list">
          <li v-for="word in item.words" :key="word" class="word-chip">{{ word }}</li>
          <li v-if="!item.words.length" class="word-chip is-empty">—</li>
        </ul>
      </section>
    </template>
  </article>
</template>

<style scoped>
.character-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 504px;
  padding: 14px 14px 16px;
  border: 1px solid #e5ded1;
  border-radius: 14px;
  background: #ffffff;
}

.card-pinyin {
  display: flex;
  flex-direction: column;
  /* 固定高度，保证“多音字”那一行不会把下面的格子挤下去，三张卡片保持对齐 */
  height: 96px;
  padding: 2px 8px 0;
}

.pinyin-all {
  margin: 4px 0 0;
  font-size: 11px;
  line-height: 1.3;
  color: #a08a6c;
  text-align: center;
}

.card-core {
  display: flex;
  align-items: center;
  gap: 10px;
}

.char-grid {
  position: relative;
  flex: 0 0 auto;
  width: 160px;
  height: 160px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.grid-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.char-glyph {
  position: relative;
  font-family: var(--hz-font);
  font-size: 108px;
  line-height: 1;
  color: #23211f;
}

.char-meta {
  flex: 1 1 auto;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.meta-row {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 5px 8px;
  border-radius: 8px;
  background: #f7f4ee;
}

.meta-row dt {
  font-size: 11px;
  color: #978d7e;
}

.meta-row dd {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #33302b;
}

.meta-row dd small {
  font-size: 11px;
  font-weight: 400;
  color: #978d7e;
}

.card-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
}

.card-block:first-of-type {
  flex: 1 1 auto;
  overflow: hidden;
}

.block-title {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  color: #8d8475;
}

.stroke-list,
.word-list {
  display: flex;
  flex-wrap: wrap;
  gap: 3px 4px;
  margin: 0;
  padding: 0;
  list-style: none;
  overflow: hidden;
}

.stroke-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  border: 1px solid #e3ded4;
  border-radius: 6px;
  background: #fbfaf7;
  font-size: 11.5px;
  color: #4b463f;
}

.stroke-chip b {
  font-size: 10px;
  font-weight: 600;
  color: #a9a094;
}

.word-chip {
  padding: 3px 9px;
  border-radius: 999px;
  background: #eaf3f1;
  color: #2b6b67;
  font-size: 14px;
  letter-spacing: 0.02em;
}

.word-chip.is-empty {
  background: #f2efe9;
  color: #a9a094;
}

.character-card.is-empty {
  border-style: dashed;
  background: #fcfbf8;
}
</style>
