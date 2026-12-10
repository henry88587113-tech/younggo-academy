# 오픈소스 라이선스 (AI 아바타 영어 튜터 · V6)

AI 아바타 튜터는 **상업용 판매가 가능한 MIT 라이선스** 구성만 사용합니다.
외부 유료 API(LLM·TTS·아바타 SaaS) 호출은 0회이며, 3D 아바타는 브라우저에서 직접 그립니다.

| 구성 요소 | 용도 | 라이선스 | 비고 |
| --- | --- | --- | --- |
| [three.js](https://threejs.org) `^0.171.0` | 3D 아바타(립싱크·눈깜빡임·호흡) | MIT | `src/components/tutor/TutorAvatar.jsx` 에서 동적 import (별도 청크, 필요할 때만 로드) |
| Web Speech API (`speechSynthesis`) | 영어 발음 재생 | 브라우저 내장 | 오디오 파일·유료 TTS 없음 |
| Web Speech API (`SpeechRecognition`) | 학생 음성 인식 | 브라우저 내장 | 미지원 브라우저는 텍스트 입력으로 대체 |
| 자체 규칙 엔진 `src/lib/aiTutor.js` | 문법 교정·회화 응답 | 이 저장소 소유 | 외부 호출 없음 |

> `met4citizen/TalkingHead`(MIT) 같은 외부 아바타 라이브러리를 쓰지 않고 three.js 로 직접 구현했습니다.
> CDN 의존이 없어 학원 내부망·구형 브라우저에서도 동작하고, 3D 로드가 실패하면 SVG 폴백으로 전환됩니다.

## 배포 시 라이선스 고지 의무 (MIT)

MIT 라이선스는 **저작권 고지와 허가 문구를 소프트웨어 사본에 포함**할 것을 요구합니다.
상업용으로 판매·배포하기 전에 아래 중 한 가지를 해 주세요.

1. 앱 하단(푸터) 또는 `/license` 화면에 이 문서 링크를 노출, 또는
2. 배포 패키지(설치형·앱스토어 빌드)에 `THIRD_PARTY_NOTICES.txt` 로 포함

three.js 고지 원문:

```
The MIT License

Copyright © 2010-2024 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## 외부 실시간 엔진(Gemini Live 등)을 붙일 때

`src/lib/aiTutor.js` 의 `externalEngineAdapter()` 자리에 연결합니다. 이때는

- API 키를 브라우저에 두지 말고 서버 프록시에 보관하고,
- 대화량 기반 과금이 발생하므로 원장님이 켤 때만 호출하도록 제한하며,
- 해당 제공자의 약관·가격을 별도로 확인해야 합니다.
