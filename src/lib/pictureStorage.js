/**
 * pictureStorage.js — 그림책·교재 사진/PDF 를 게임에 넣을 수 있는 그림으로 바꾼다
 *
 * 성헌님 승인(2026-12-16 "이거 좋다 가자"): STEP 1 에서 올린 교재 그림은
 *   · 브라우저에서 **최대 800px** 로 줄이고 **WebP**(안 되면 JPEG)로 압축해
 *   · Firestore 문서 한도(1MB)를 넘지 않는 **dataURL** 로 저장한다.
 *   · PDF 는 1~3페이지만 캔버스에 그려 같은 방식으로 그림을 뽑는다.
 *
 * 이 파일은 브라우저(canvas)에서만 동작한다. 순수 계산은 pictureQuestions.js 에 있다.
 */

import { dataUrlBytes } from '@/lib/pictureQuestions';

export const PICTURE_MAX_SIDE = 800;
/** 그림 한 장 목표 용량 — 넘으면 화질을 낮추고, 그래도 넘으면 크기를 줄인다 */
export const PICTURE_TARGET_BYTES = 150 * 1024;
export const PICTURE_MAX_BYTES = 240 * 1024;
/** PDF 는 앞 3페이지만 (그림책 한 장면 = 문제 한 세트) */
export const PICTURE_PDF_MAX_PAGES = 3;
export const PICTURE_ACCEPT = '.jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf';

export function isPdfFile(file) {
  return !!file && (/\.pdf$/i.test(file.name || '') || file.type === 'application/pdf');
}

export function isImageFile(file) {
  return !!file && (/^image\//i.test(file.type || '') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name || ''));
}

function fillWhite(ctx, width, height) {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

/**
 * 캔버스 → 압축된 dataURL.
 * WebP 를 지원하지 않는 브라우저는 같은 품질의 JPEG 로 떨어진다(투명 배경은 흰색).
 */
function encodeCanvas(canvas, quality) {
  try {
    const webp = canvas.toDataURL('image/webp', quality);
    if (/^data:image\/webp/i.test(webp)) return webp;
  } catch (e) { /* 아래 JPEG 로 */ }
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * 캔버스를 목표 용량까지 줄인다.
 * @returns {{imageUrl:string, width:number, height:number, bytes:number}}
 */
export function compressCanvas(sourceCanvas, { maxSide = PICTURE_MAX_SIDE, targetBytes = PICTURE_TARGET_BYTES } = {}) {
  let side = maxSide;
  let best = null;
  for (let sizeTry = 0; sizeTry < 3; sizeTry += 1) {
    const ratio = Math.min(1, side / Math.max(sourceCanvas.width, sourceCanvas.height));
    const width = Math.max(1, Math.round(sourceCanvas.width * ratio));
    const height = Math.max(1, Math.round(sourceCanvas.height * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('그림을 줄일 화면을 만들지 못했어요.');
    fillWhite(ctx, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sourceCanvas, 0, 0, width, height);

    for (const quality of [0.72, 0.62, 0.52, 0.44]) {
      const imageUrl = encodeCanvas(canvas, quality);
      const bytes = dataUrlBytes(imageUrl);
      if (!best || bytes < best.bytes) best = { imageUrl, width, height, bytes };
      if (bytes <= targetBytes) return { imageUrl, width, height, bytes };
    }
    side = Math.round(side * 0.8);
  }
  return best;
}

/** 이미지 파일 → 캔버스 (createImageBitmap 우선, 없으면 Image) */
async function fileToCanvas(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      fillWhite(ctx, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0);
      if (bitmap.close) bitmap.close();
      return canvas;
    } catch (e) { /* Image 로 재시도 */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('이 사진을 열지 못했어요. JPG·PNG로 저장해 다시 올려 주세요.'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    fillWhite(ctx, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 그림 파일 1장 → 저장용 그림 */
export async function fileToPicture(file) {
  if (!isImageFile(file)) throw new Error('그림 파일(JPG·PNG·WebP)이 아니에요.');
  const canvas = await fileToCanvas(file);
  const out = compressCanvas(canvas);
  return {
    ...out,
    name: file.name || '그림',
    source: 'IMAGE',
    originalBytes: Number(file.size) || 0,
  };
}

/* ───────────────────────────── PDF ───────────────────────────── */

let pdfModulePromise = null;

/**
 * PDF.js 를 처음 쓸 때만 내려받는다(별도 청크).
 * 학습 사이트가 PDF 를 안 쓰면 이 코드는 브라우저로 가지 않는다.
 */
async function loadPdfJs() {
  if (!pdfModulePromise) {
    pdfModulePromise = (async () => {
      const pdfjs = await import('pdfjs-dist/build/pdf.mjs');
      const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
      if (worker?.default) pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      return pdfjs;
    })().catch((e) => {
      pdfModulePromise = null;
      throw new Error('PDF를 읽는 준비를 하지 못했어요. 페이지를 사진으로 찍어 올려 주세요.');
    });
  }
  return pdfModulePromise;
}

/**
 * PDF 파일 → 앞 1~3페이지 그림.
 * @returns {Promise<Array<{imageUrl,bytes,width,height,name,source,pageNo}>>}
 */
export async function pdfToPictures(file, { maxPages = PICTURE_PDF_MAX_PAGES } = {}) {
  const pdfjs = await loadPdfJs();
  const buffer = await file.arrayBuffer();
  let doc;
  try {
    doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false }).promise;
  } catch (e) {
    throw new Error('PDF를 열지 못했어요. 암호가 걸렸거나 손상된 파일이면 페이지를 사진으로 찍어 올려 주세요.');
  }
  const limit = Math.max(1, Math.min(maxPages, doc.numPages || 1));
  const pictures = [];
  try {
    for (let pageNo = 1; pageNo <= limit; pageNo += 1) {
      const page = await doc.getPage(pageNo);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(3, Math.max(0.4, PICTURE_MAX_SIDE / Math.max(1, base.width)));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('PDF 페이지를 그릴 화면을 만들지 못했어요.');
      fillWhite(ctx, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      const out = compressCanvas(canvas);
      pictures.push({
        ...out,
        name: `${String(file.name || 'PDF').replace(/\.pdf$/i, '')} ${pageNo}쪽`,
        source: 'PDF',
        pageNo,
      });
      page.cleanup?.();
    }
  } finally {
    try { doc.destroy(); } catch (e) { /* noop */ }
  }
  return pictures;
}

/**
 * 올린 파일들 → 저장용 그림 목록 (PDF 는 페이지별로 펼친다).
 * @returns {Promise<{pictures: object[], errors: string[], pdfPages: number}>}
 */
export async function preparePictureFiles(files, { maxPages = PICTURE_PDF_MAX_PAGES } = {}) {
  const list = Array.from(files || []);
  const pictures = [];
  const errors = [];
  let pdfPages = 0;
  for (const file of list) {
    try {
      if (isPdfFile(file)) {
        const pages = await pdfToPictures(file, { maxPages });
        pdfPages += pages.length;
        pictures.push(...pages);
        if (pages.length === maxPages) {
          errors.push(`${file.name}: PDF는 앞 ${maxPages}페이지만 담았어요.`);
        }
      } else if (isImageFile(file)) {
        pictures.push(await fileToPicture(file));
      } else {
        errors.push(`${file.name}: JPG·PNG·WebP 사진이나 PDF만 올릴 수 있어요.`);
      }
    } catch (e) {
      errors.push(`${file.name}: ${e?.message || '그림을 읽지 못했어요.'}`);
    }
  }
  return { pictures, errors, pdfPages };
}

/** 저장해 둔 그림을 다른 곳(다른 세트)으로 옮길 때 쓰는 얕은 복사 */
export function pictureFromStored(page) {
  return {
    imageUrl: page.imageUrl,
    bytes: dataUrlBytes(page.imageUrl),
    name: page.name || '그림',
    source: page.source || 'IMAGE',
    pageNo: page.pageNo || 0,
  };
}
