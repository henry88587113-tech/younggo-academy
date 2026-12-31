// 2026-12-31 🎬 플레이온 「실제 학생 후기 · 향상 증거」 + 🌍 「세계가 검증한 4가지 모델」 회귀 테스트 (SW playon-shell-v40)
//   node qa-gate/student-reviews-tests.mjs
//
//  #1 공개 YouTube 쇼츠 3편(검증된 ID만) · 클릭 전 iframe 0개(facade)
//  #2 실제 별점 후기 8건 · 개인정보(이메일·전화) 0건
//  #3 실증 증거 리포트 v1 수치 그대로 · 정직한 연구 표기(측정 예정)
//  #4 금지어(e스포츠·국가공인·취업 보장·누구나 무료) 0건 · 에듀스포츠 표기
//  #5 본사 홈(#/) · 학원 관계자 소개서(#/intro) 양쪽 배치 + 헤더 점프 + SW v40
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const reviews = root('src/components/public/home/StudentReviewsSection.jsx');
const models = root('src/components/public/home/WorldModelsSection.jsx');
const home = root('src/pages/public/HomePage.jsx');
const intro = root('src/pages/public/IntroPage.jsx');
const header = root('src/components/public/PublicHeader.jsx');
const sw = root('public/sw.js');
const both = `${reviews}\n${models}`;

// #1 실제 공개 YouTube 쇼츠 3편 — oEmbed·HTTP 200 확인된 ID만
for (const id of ['M6-l_cOl3o8', '5GazLfPxz-M', 'nNcJaVxN1xg']) {
  assert.ok(reviews.includes(`id: '${id}'`), `검증된 쇼츠 ID: ${id}`);
}
const ids = [...reviews.matchAll(/^\s+id: '([A-Za-z0-9_-]{11})',$/gm)].map((m) => m[1]);
assert.deepEqual(ids, ['M6-l_cOl3o8', '5GazLfPxz-M', 'nNcJaVxN1xg'], '검증되지 않은 영상 ID 없음');
assert.match(reviews, /https:\/\/i\.ytimg\.com\/vi\/\$\{v\.id\}\/oardefault\.jpg/, '썸네일은 i.ytimg.com 에서만');
assert.match(reviews, /https:\/\/www\.youtube-nocookie\.com\/embed\/\$\{openVideo\.id\}\?autoplay=1/, '클릭 시에만 iframe 재생');
assert.match(reviews, /const \[playing, setPlaying\] = useState\(null\)/, '처음에는 영상 재생 없음(facade)');
assert.ok(reviews.indexOf('{playing && openVideo ?') > 0 && reviews.indexOf('<iframe') > reviews.indexOf('{playing && openVideo ?'), 'iframe 은 클릭 뒤에만 렌더');

// #2 실제 별점 후기 8건 · 개인정보 0건
const originals = [...reviews.matchAll(/^\s+original: /gm)];
assert.equal(originals.length, 8, '실제 후기 8건');
assert.match(reviews, /name: '익명 학습자'/, '익명은 익명 학습자로 표기');
for (const name of ['승후니', 'Faizah O.', '무미낫', 'George S.', 'Favour E. (에디)', 'Abigail N. (안애비)']) {
  assert.ok(reviews.includes(`name: '${name}'`), `후기 작성자 표기: ${name}`);
}
assert.ok(!/[\w.+-]+@[\w-]+\.[A-Za-z]{2,}/.test(both), '이메일 패턴 0건');
assert.ok(!/01[016789][-. ]?\d{3,4}[-. ]?\d{4}/.test(both), '전화번호 패턴 0건');
assert.ok(!/owner_user_id|display_name|readclick_reviews'|class_id/.test(reviews.replace(/\/\/.*$/gm, '')), '내부 필드명 노출 없음');

// #3 실증 증거 리포트 v1 수치 · 정직한 표기
for (const token of ['4,661', '84.8', '497세션', '2,114문항', '2,320', '무미낫 1,147판 + 헤라 1,173판', '10.5281/zenodo.25700588', '2027 1기 사전→사후 공식 향상폭은 아직 측정 예정', '수업 · 꾸준함 · 게임 반복']) {
  assert.ok(reviews.includes(token), `실증 수치·표기: ${token}`);
}

// #4 금지어 0건 · 에듀스포츠
for (const bad of ['e스포츠', '국가공인', '취업 보장', '누구나 무료']) {
  assert.ok(!both.includes(bad), `금지어 0건: ${bad}`);
}
for (const token of ['듀오링고', '카훗', '스크립스 스펠링 비', '지오게서', '에듀스포츠', '3:3 에듀스포츠 팀전 + 자동 중계', '$109,433', '$105,427', '암스테르담', '노벨상 연회장']) {
  assert.ok(models.includes(token), `4대 모델 비교 내용: ${token}`);
}
assert.ok(!/<img|background-image|\.(png|jpg|svg)/i.test(models), '타사 로고·이미지 0건(텍스트 비교만)');

// #5 배치 · 점프 · SW
assert.ok(home.includes('<StudentReviewsSection />') && home.includes('<WorldModelsSection />'), '본사 홈 #/ 에 배치');
assert.ok(home.indexOf('<StudentReviewsSection />') < home.indexOf('<WorldModelsSection />'), '후기 → 4대 모델 순서');
assert.ok(intro.includes('<StudentReviewsSection compact />') && intro.includes('<WorldModelsSection compact />'), '학원 관계자 소개서 #/intro 에 배치');
assert.ok(header.includes("scrollTo: 'student-reviews'"), '헤더에서 후기·근거 섹션으로 점프');
assert.match(sw, /const CACHE = 'playon-shell-v(?:4[0-9]|[5-9][0-9])';/);

console.log('플레이온 학생 후기·세계 모델 섹션 PASS (쇼츠 3편 facade · 후기 8건 · 수치 4개 · 금지어 0 · 본사 홈+소개서 · SW v40)');
