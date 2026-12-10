/**
 * stripeStub.js — 브라우저(Standalone) 실행용 Stripe 스텁.
 *
 * Base44 배포판은 npm:stripe 를 Edge Function 런타임에서 불러온다.
 * 브라우저 번들에는 Stripe 서버 SDK가 없고, 결제 시크릿도 없으므로
 * 결제 플로우는 "설정 누락"으로 안전하게 실패(fail closed)하도록 만든다.
 */
export default class StripeStub {
  constructor(_key, _options) {
    /* 실제 결제는 이 데모에서 지원하지 않는다 */
  }

  get checkout() {
    return {
      sessions: {
        async create() {
          throw new Error('Stripe 결제는 이 데모(Standalone) 빌드에서 지원되지 않습니다.');
        },
      },
    };
  }

  get subscriptions() {
    return {
      async retrieve() {
        throw new Error('Stripe 결제는 이 데모(Standalone) 빌드에서 지원되지 않습니다.');
      },
    };
  }

  get webhooks() {
    return {
      constructEvent() {
        throw new Error('Stripe 웹훅은 이 데모(Standalone) 빌드에서 지원되지 않습니다.');
      },
    };
  }

  get billingPortal() {
    return {
      sessions: {
        async create() {
          throw new Error('Stripe 결제는 이 데모(Standalone) 빌드에서 지원되지 않습니다.');
        },
      },
    };
  }
}
