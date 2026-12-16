# 관제탑 사본 — 실제 원본은 `bmn-monitor` 저장소

이 폴더는 **사본**입니다. 고칠 곳은 `henry88587113-tech/bmn-monitor` 저장소입니다
(로봇·전 문항 검수 카드가 그쪽에서 먼저 늘어나면서 실제 원본이 옮겨 갔습니다).

- 앱 주소: <https://henry88587113-tech.github.io/bmn-monitor/>
- 여기 파일은 `scripts/deploy-bmn-monitor.sh` 가 옛 버전으로 덮어쓰지 않도록
  2026-12-16 에 최신(v2) 내용으로 맞춰 둔 사본입니다.

고칠 때:

```bash
git clone https://github.com/henry88587113-tech/bmn-monitor.git
# 수정 후
git add -A && git commit -m "fix(관제탑): …" && git push origin main
```

이 사본도 같이 맞춰 두려면 위 저장소의 `index.html` · `sw.js` · `manifest.json` · `snapshot.json` 을
이 폴더로 복사하면 됩니다.
