import html2canvas from 'html2canvas';
import JSZip from 'jszip';

/** 把 DOM 节点渲染成 canvas（用于导出图片） */
export function captureElement(element, scale = 2) {
  return html2canvas(element, {
    scale,
    backgroundColor: '#ffffff',
    useCORS: true,
    logging: false,
    width: element.scrollWidth,
    height: element.scrollHeight,
  });
}

/** canvas -> Blob */
export function canvasToBlob(canvas, format = 'png', quality = 0.92) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('图片生成失败'))),
      format === 'jpg' ? 'image/jpeg' : 'image/png',
      quality,
    );
  });
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const pad = (n, len = 3) => String(n).padStart(len, '0');

/**
 * 依次把每一页渲染成图片并打包成 zip。
 * @param {object} options
 * @param {number} options.totalPages 总页数
 * @param {() => HTMLElement} options.getPageElement 取当前页 DOM
 * @param {(index:number) => Promise<void>} options.goToPage 切到第 index 页（并等待渲染完成）
 * @param {(done:number, total:number) => void} options.onProgress 进度回调
 * @param {() => boolean} [options.shouldStop] 是否已被用户取消
 * @param {number} [options.scale] 缩放倍数
 * @param {'png'|'jpg'} [options.format] 图片格式
 * @param {string} options.fileBaseName 文件名前缀
 */
export async function exportAllPages({
  totalPages,
  getPageElement,
  goToPage,
  onProgress,
  shouldStop,
  scale = 2,
  format = 'png',
  fileBaseName,
  onPageDone,
}) {
  const zip = new JSZip();
  const ext = format === 'jpg' ? 'jpg' : 'png';
  let done = 0;

  for (let index = 0; index < totalPages; index += 1) {
    if (shouldStop?.()) break;
    await goToPage(index);
    const element = getPageElement();
    if (!element) continue;
    // 等两帧，确保字体与布局稳定后再截图
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const canvas = await captureElement(element, scale);
    const blob = await canvasToBlob(canvas, format);
    const name = `${fileBaseName}_第${pad(index + 1)}张.${ext}`;
    zip.file(name, blob);
    done += 1;
    onProgress?.(done, totalPages);
    onPageDone?.(index, name);
  }

  if (!done) return { blob: null, count: 0 };
  const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
  return { blob, count: done };
}
