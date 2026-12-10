# functions/ — 결제 서버 승인·웹훅 (배포용 템플릿)

이 폴더의 `paymentVerify.js` 는 **결제 승인(confirm)·Stripe 웹훅 검증**을 담당하는
Cloud Functions 템플릿입니다. **현재 저장소에서는 배포하지 않으며 실행되지 않습니다.**

웹사이트(GitHub Pages)는 정적 파일만 올릴 수 있어서 시크릿 키를 안전하게 보관할 곳이 없습니다.
그래서 브라우저(본사 결제 테스트실 `#/hq/payment-lab`)는

1. 테스트 결제창 호출
2. 결과 리다이렉트 수신
3. 주문 기록과 금액 대조
4. 멱등키로 중복 승인 차단
5. 테스트 로그 저장

까지만 하고, **실제 승인·정산은 이 함수를 배포한 뒤** 서버에서 처리합니다.

## 배포 절차 (실결제 전환 시)

```bash
# 1) Firebase 프로젝트(playon-academy)에 Cloud Functions 사용 설정 (Blaze 필요)
cd functions
npm init -y
npm i firebase-admin firebase-functions express stripe
npm i -D firebase-functions-test

# 2) 시크릿 등록 (저장소·코드에 절대 넣지 않는다)
firebase functions:secrets:set TOSS_SECRET_KEY
firebase functions:secrets:set STRIPE_SECRET_KEY
firebase functions:secrets:set STRIPE_WEBHOOK_SECRET

# 3) 환경변수 (본사 관리자 이메일 화이트리스트)
#    firebase.json 의 functions 환경변수 또는 .env 파일(배포 전용, 커밋 금지)
PAYMENT_LAB_HQ_EMAILS=henry88587113@gmail.com,henry7113@gmail.com

# 4) 배포
firebase deploy --only functions
```

`firebase.json` 에 다음 항목이 필요합니다(아직 추가하지 않았습니다 — 배포 시점에 추가).

```json
{
  "functions": { "source": "functions" }
}
```

## 라우트

| 경로 | 역할 | 인증 |
| --- | --- | --- |
| `POST /confirmToss` | 토스 승인 API 호출 + 금액·멱등 검증 | Firebase ID 토큰 + 본사 이메일 |
| `POST /createStripeIntent` | 서버가 요금제 표에서 금액 재계산 후 PaymentIntent 생성 | 동일 |
| `POST /stripeWebhook` | Stripe 서명 검증 → 이벤트 중복 차단 → 금액 재검증 → 지급 | Stripe-Signature |

## 안전 장치

- 라이브 키(`live_`, `sk_live_`, `pk_live_`)는 `PAYMENT_LAB_ALLOW_LIVE=true` 전까지 거부합니다.
- 금액은 언제나 Firestore 주문 기록(`hq_payment_test_orders`) 또는 `BillingPlan` 표에서 다시 계산합니다.
- 멱등키(`captured_idempotency_keys`)와 Stripe 이벤트 id(`hq_payment_test_stripe_events`)로
  중복 청구·중복 지급을 막습니다.
- 웹훅 서명은 Stripe 공식 방식(`t=…,v1=HMAC_SHA256(secret, "<t>.<rawBody>")`)으로 검증합니다.
- 카드번호·CVC·유효기간은 저장·로깅하지 않습니다.

## 참고

- 결제 테스트실 화면: `src/pages/hq/HQPaymentLab.jsx`
- 클라이언트 검증 로직: `src/lib/paymentLab.js`
- 설계·보안 문서: `docs/PAYMENT_LAB.md`
