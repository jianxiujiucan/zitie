/**
 * 笔顺表布局的共用计算：页面分页与 StrokeOrderCard 必须使用同一套规则，
 * 否则“显示内容”和“分页预留行数”会在笔画换行时不一致。
 */

/** 每行格数：与写字表版式5 的列数一致 */
export const CELLS_PER_ROW = 8;
/** 笔顺首行第 1 格用于显示范字 */
export const FIRST_ROW_STROKE_CELLS = CELLS_PER_ROW - 1;

/** 按当前数据源实际可展示的笔画数（SVG 不符时回退文字笔画名称） */
export function getDisplayedStrokeTotal(item, strokePaths) {
  if (!item?.char) return 0;
  if (strokePaths && strokePaths.length === item.strokeCount) {
    return strokePaths.length;
  }
  return item.strokeNames?.length ?? 0;
}

/** 笔画需要几行田字格：首行 7 格，续行每行 8 格 */
export function getStrokeRowCount(strokeTotal) {
  if (strokeTotal <= FIRST_ROW_STROKE_CELLS) return 1;
  return (
    1 +
    Math.ceil((strokeTotal - FIRST_ROW_STROKE_CELLS) / CELLS_PER_ROW)
  );
}

/**
 * 把笔画按真实格宽拆成多行。
 * 每行保存各格的全局步序号，null 表示空格；无笔画时仍保留一行空格。
 */
export function buildStrokeRows(strokeTotal) {
  const rowCount = getStrokeRowCount(strokeTotal);

  return Array.from({ length: rowCount }, (_, rowIndex) => {
    const isFirstRow = rowIndex === 0;
    const cellCount = isFirstRow ? FIRST_ROW_STROKE_CELLS : CELLS_PER_ROW;
    const start = isFirstRow
      ? 0
      : FIRST_ROW_STROKE_CELLS + (rowIndex - 1) * CELLS_PER_ROW;

    return Array.from({ length: cellCount }, (_, cellIndex) => {
      const step = start + cellIndex;
      return step < strokeTotal ? step : null;
    });
  });
}

/**
 * 一个字占用的“行组”数：一行拼音 + 一行田字格为 1 组。
 * 笔顺行之外还要加上最后的临摹练习行。
 */
export function getCharRowUnits(item, strokePaths) {
  return getStrokeRowCount(getDisplayedStrokeTotal(item, strokePaths)) + 1;
}
