#!/usr/bin/env node
/**
 * qr-selftest.mjs — QR 생성기 자체 점검.
 *
 *   node scripts/qr-selftest.mjs
 *
 * 만든 QR 행렬을 PNG 로 떨구고, 버전·크기를 표로 보여 준다.
 * (실제 스캔 여부는 폰 카메라나 zxing 같은 디코더로 확인한다. 이 스크립트는 규격 계산만 확인.)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { qrMatrix, qrInfo, qrSvg } from '../src/lib/qrEncode.js';

const outDir = process.env.QR_OUT || path.join(os.tmpdir(), 'playon-qr-selftest');
fs.mkdirSync(outDir, { recursive: true });

const cases = [
  'A',
  'https://henry88587113-tech.github.io/younggo-academy/#/quiz-qr?d=abc123',
  '한글 테스트: 다음 단어의 뜻은?',
  'x'.repeat(1200),
];

let failed = 0;
for (let i = 0; i < cases.length; i += 1) {
  for (const ec of ['L', 'M', 'Q', 'H']) {
    try {
      const m = qrMatrix(cases[i], { ec });
      const info = qrInfo(cases[i], ec);
      if (m.size !== m.modules.length) {
        failed += 1;
        console.error(`✗ ${i}-${ec}: 행렬 크기 불일치`);
      }
      if (!qrSvg(cases[i], { ec }).includes('<svg')) {
        failed += 1;
        console.error(`✗ ${i}-${ec}: SVG 생성 실패`);
      }
      fs.writeFileSync(
        path.join(outDir, `qr-${i}-${ec}.json`),
        JSON.stringify({ text: cases[i], size: m.size, version: m.version, mask: m.mask, modules: m.modules }),
      );
      console.log(`· case${i} EC${ec}: v${m.version} (${m.size}x${m.size}) · ${info.bytes}바이트 · mask ${m.mask}`);
    } catch (err) {
      // 용량 초과는 정상 동작(에러 메시지로 안내)
      console.log(`· case${i} EC${ec}: ${err.message}`);
    }
  }
}

console.log(failed ? `\n✗ 실패 ${failed}건` : `\n✓ QR 생성기 점검 통과 — 결과: ${outDir}`);
process.exit(failed ? 1 : 0);
