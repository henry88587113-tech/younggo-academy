// 미로 통로 점검 — 벽 대칭·문 칸 막다른 길·도달성 (여러 시드·코스)
import { buildEscapeLevel, ESCAPE_COURSES, verifyEscapeReachability } from '../src/lib/escapeMaze.js';
const DIRS = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
const OPP = { n: 's', s: 'n', e: 'w', w: 'e' };
let seeds = 0, mismatch = 0, deadEnd = 0, unreachable = 0, doorDead = [];
for (const course of ESCAPE_COURSES) {
  for (let seed = 1; seed <= 200; seed += 1) {
    const level = buildEscapeLevel(course.id, seed);
    seeds += 1;
    const at = (x, y) => level.cells[y * level.cols + x];
    for (let y = 0; y < level.rows; y += 1) {
      for (let x = 0; x < level.cols; x += 1) {
        for (const [dir, [dx, dy]] of Object.entries(DIRS)) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= level.cols || ny >= level.rows) continue;
          if (at(x, y)[dir] !== at(nx, ny)[OPP[dir]]) mismatch += 1;
        }
      }
    }
    for (const door of level.doors) {
      const cell = at(door.x, door.y);
      const open = ['n', 'e', 's', 'w'].filter((d) => !cell[d]).length;
      if (open < 2) { deadEnd += 1; doorDead.push(`${course.id}/${seed}/${door.id}`); }
    }
    const reach = verifyEscapeReachability(level);
    if (!reach.ok) unreachable += 1;
  }
}
console.log(JSON.stringify({ seeds, wallMismatch: mismatch, doorDeadEnds: deadEnd, unreachableMazes: unreachable, sample: doorDead.slice(0, 5) }, null, 2));
