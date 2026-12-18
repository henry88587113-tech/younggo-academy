/**
 * logoImage.js — 학원 로고 파일을 앱에서 바로 쓸 수 있는 256px PNG DataURL 로 만든다.
 *
 * 왜 줄이는가
 *  - 로고는 공개 홈페이지 헤더/푸터, 학생 사이드바, 원장 대시보드, PWA 앱 아이콘에
 *    같은 값으로 쓰인다. 원본 사진(수 MB)을 그대로 저장하면 localStorage·DB 가 버티지 못한다.
 *  - 256px 이면 홈 화면 아이콘(192/256)과 사이트 로고(최대 64px 표시)에 충분하다.
 */

export const LOGO_MAX_SIZE = 256;
// 폰 카메라로 찍은 고화질 사진도 한 번에 올릴 수 있게 원본 허용치를 20MB 로 둔다(캔버스에서 256px 로 축소).
export const LOGO_MAX_INPUT_BYTES = 20 * 1024 * 1024;

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('파일을 읽을 수 없습니다.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지를 열 수 없습니다. PNG·JPG·WEBP 파일을 사용해 주세요.'));
    img.src = dataUrl;
  });
}

/**
 * 파일 → 리사이즈 PNG DataURL
 * square=true: 가운데 정사각 크롭 (로고·앱 아이콘)
 * square=false: 비율 유지, 긴 변을 maxSize 로 축소 (히어로 이미지)
 */
export async function fileToResizedDataUrl(file, { maxSize = LOGO_MAX_SIZE, square = true, maxBytes = LOGO_MAX_INPUT_BYTES } = {}) {
  if (!file) throw new Error('파일이 없습니다.');
  if (!/^image\//.test(file.type)) {
    throw new Error('이미지 파일만 올릴 수 있습니다. (PNG·JPG·WEBP·SVG)');
  }
  if (file.size > maxBytes) {
    throw new Error(`이미지 원본은 ${Math.round(maxBytes / 1024 / 1024)}MB 이하로 올려 주세요.`);
  }

  const raw = await readFileAsDataUrl(file);
  const img = await loadImage(raw);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (square) {
    const side = Math.min(w, h);
    const sx = (w - side) / 2;
    const sy = (h - side) / 2;
    const target = Math.min(maxSize, side); // 작은 원본은 늘리지 않는다
    canvas.width = maxSize;
    canvas.height = maxSize;
    ctx.clearRect(0, 0, maxSize, maxSize);
    ctx.drawImage(img, sx, sy, side, side, (maxSize - target) / 2, (maxSize - target) / 2, target, target);
  } else {
    const scale = Math.min(1, maxSize / Math.max(w, h));
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  }

  return canvas.toDataURL('image/png');
}

/** 파일 → 정사각 256px PNG DataURL (로고 전용) */
export async function fileToLogoDataUrl(file, maxSize = LOGO_MAX_SIZE) {
  return fileToResizedDataUrl(file, { maxSize, square: true });
}

/** DataURL 의 대략적인 바이트 크기 (UI 안내용) */
export function dataUrlSize(url) {
  if (!url || !url.startsWith('data:')) return 0;
  const base64 = url.split(',')[1] || '';
  return Math.round((base64.length * 3) / 4);
}
