import html2canvas from 'html2canvas';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';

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

/**
 * 依次把每一页渲染成图片并合成一个多页 PDF（每张卡片一页，无缩放无白边）。
 * 用 pdf-lib 以二进制方式构建：图片字节直接嵌入，不经过 base64 拼接，
 * 避免 jsPDF 方案在页数多、PNG 体积大时触发 “Invalid string length” 上限。
 * 参数与 exportAllPages 相同；中途取消时已生成的页仍会合成 PDF 返回。
 */
export async function exportAllPagesAsPdf({
  totalPages,
  getPageElement,
  goToPage,
  onProgress,
  shouldStop,
  scale = 2,
  format = 'png',
}) {
  const pdf = await PDFDocument.create();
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
    const bytes = await blob.arrayBuffer();
    const image = format === 'jpg' ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes);
    // 以卡片的 CSS 尺寸作为 PDF 页面尺寸（1px = 1pt），图片本身保持 scale 倍清晰度
    const pageWidth = canvas.width / scale;
    const pageHeight = canvas.height / scale;
    const page = pdf.addPage([pageWidth, pageHeight]);
    page.drawImage(image, { x: 0, y: 0, width: pageWidth, height: pageHeight });
    done += 1;
    onProgress?.(done, totalPages);
  }

  if (!done) return { blob: null, count: 0 };
  const bytes = await pdf.save();
  return { blob: new Blob([bytes], { type: 'application/pdf' }), count: done };
}
