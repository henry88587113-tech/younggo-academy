/**
 * base44Client.js — Base44 없이 동작하는 독립(Standalone) 클라이언트.
 *
 * Base44 SDK와 동일한 표면을 제공한다.
 *   base44.entities.<Name>.list / filter / get / create / update / delete
 *   base44.asServiceRole.entities.<Name>...
 *   base44.auth.me / logout / redirectToLogin / loginViaEmailPassword ...
 *   base44.integrations.Core.UploadFile
 *   base44.functions.invoke(name, payload)  ← src/server/functions/* 를 브라우저에서 그대로 실행
 *
 * 저장소는 두 가지 모드로 동작한다.
 *   1) Firestore 모드 (기본): 플레이온 전용 Firebase 프로젝트(playon-academy)의
 *      Cloud Firestore 에 실제로 저장된다. 기기·브라우저가 달라도 같은 데이터.
 *   2) 로컬 모드 (폴백): Firebase 에 연결할 수 없을 때만 localStorage 데모 DB 사용.
 */
import { createEntityProxy, resetDb } from './demoDb.js';
import { reportUserBlock } from '@/lib/errorReporter';
import {
  createFirestoreEntityProxy,
  firebaseAuthActions,
  getDataMode,
  isFirestore,
  refreshCollections,
  resetFirestoreData,
} from './firestoreDb.js';
import {
  currentUser,
  getDemoRole,
  setUserByEmail,
  setDemoRoleKey,
  logoutAndGo,
  navigate,
} from './localSession.js';

const ENTITY_METHODS = ['list', 'filter', 'get', 'create', 'bulkCreate', 'update', 'delete', 'deleteMany'];

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('파일을 읽을 수 없습니다.'));
    reader.readAsDataURL(file);
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 같은 이름의 Entity API 두 벌(로컬/실서버)을 두고, 호출 시점의 모드로 보낸다.
 * 부팅(initDataStore)이 끝난 뒤에는 항상 실서버로 향한다.
 */
function createDispatchingEntityProxy(getActor) {
  const local = createEntityProxy(getActor);
  const remote = createFirestoreEntityProxy(getActor);
  const cache = {};
  return new Proxy(
    {},
    {
      get(_target, name) {
        if (typeof name !== 'string') return undefined;
        if (!cache[name]) {
          const api = {};
          for (const method of ENTITY_METHODS) {
            api[method] = (...args) => (isFirestore() ? remote[name][method](...args) : local[name][method](...args));
          }
          cache[name] = api;
        }
        return cache[name];
      },
    }
  );
}

function friendlyAuthError(error) {
  const code = error?.code || '';
  const map = {
    'auth/invalid-email': '이메일 형식이 올바르지 않습니다.',
    'auth/user-disabled': '사용 중지된 계정입니다. 본사에 문의해 주세요.',
    'auth/user-not-found': '등록된 계정을 찾을 수 없습니다. 회원가입을 먼저 해 주세요.',
    'auth/wrong-password': '비밀번호가 올바르지 않습니다.',
    'auth/invalid-credential': '이메일 또는 비밀번호가 올바르지 않습니다.',
    'auth/invalid-login-credentials': '이메일 또는 비밀번호가 올바르지 않습니다.',
    'auth/email-already-in-use': '이미 가입된 이메일입니다. 로그인해 주세요.',
    'auth/weak-password': '비밀번호는 6자 이상으로 정해 주세요.',
    'auth/popup-closed-by-user': 'Google 로그인 창이 닫혔습니다.',
    'auth/unauthorized-domain': '이 주소는 Firebase 승인 도메인에 없습니다. (본사에 문의)',
    'auth/operation-not-allowed': '이 로그인 방식이 Firebase Console 에서 꺼져 있습니다.',
    'auth/network-request-failed': '네트워크 오류입니다. 잠시 후 다시 시도해 주세요.',
  };
  const err = new Error(map[code] || error?.message || '로그인에 실패했습니다.');
  err.code = code;
  return err;
}

function createLocalClient() {
  const serviceActor = () => ({ id: 'service', email: 'system@playon.local' });

  const auth = {
    async me() {
      await sleep(0);
      return currentUser();
    },
    async isAuthenticated() {
      return !!currentUser();
    },
    async loginViaEmailPassword(email, password) {
      if (isFirestore()) {
        try {
          const user = await firebaseAuthActions.signInEmailPassword(email, password);
          return user || currentUser();
        } catch (error) {
          const fe = friendlyAuthError(error);
          reportUserBlock({ site: 'playon', action: 'login', code: error?.code || fe?.code || 'login-failed', message: fe?.message || '로그인 실패' });
          throw fe;
        }
      }
      await sleep(60);
      const user = setUserByEmail(email);
      if (!user) {
        throw new Error(
          '등록된 계정을 찾을 수 없습니다. 데모 계정: hq@playon.kr · owner@ace-english.kr · jueun.park@ace-english.kr'
        );
      }
      return user;
    },
    /** Firebase Auth 는 이메일 인증 코드(OTP) 단계가 없다. */
    requiresOtp() {
      return !isFirestore();
    },
    async loginWithProvider(provider, returnTo) {
      if (isFirestore()) {
        try {
          await firebaseAuthActions.signInGoogle();
        } catch (error) {
          const fe = friendlyAuthError(error);
          reportUserBlock({ site: 'playon', action: 'login', code: error?.code || fe?.code || 'google-login-failed', message: fe?.message || 'Google 로그인 실패' });
          throw fe;
        }
        const target = returnTo && returnTo !== '/' ? returnTo : '/hq/dashboard';
        navigate(target);
        return currentUser();
      }
      setDemoRoleKey('hq');
      const target = returnTo && returnTo !== '/' ? returnTo : '/hq/dashboard';
      navigate(target);
      return currentUser();
    },
    setToken() {
      return true;
    },
    async logout(url) {
      if (isFirestore()) {
        await firebaseAuthActions.signOutToAnonymous();
      }
      const target = typeof url === 'string' && url.includes('/login') ? '/login' : '/login';
      logoutAndGo(target);
      return true;
    },
    redirectToLogin() {
      navigate('/login');
    },
    async register({ email, password, full_name } = {}) {
      if (isFirestore()) {
        try {
          return await firebaseAuthActions.registerEmailPassword(email, password, full_name);
        } catch (error) {
          const fe = friendlyAuthError(error);
          reportUserBlock({ site: 'playon', action: 'signup', code: error?.code || fe?.code || 'signup-failed', message: fe?.message || '회원가입 실패' });
          throw fe;
        }
      }
      throw new Error('데모 버전에서는 회원가입이 비활성화되어 있습니다. 우측 하단 데모 역할 전환을 이용해 주세요.');
    },
    async verifyOtp() {
      if (isFirestore()) return { access_token: 'firebase-session' };
      throw new Error('데모 버전에서는 이메일 인증을 사용하지 않습니다.');
    },
    async resendOtp() {
      if (isFirestore()) return { success: true };
      throw new Error('데모 버전에서는 이메일 인증을 사용하지 않습니다.');
    },
    async resetPasswordRequest(email) {
      if (isFirestore()) {
        const { sendPasswordResetEmail } = await import('firebase/auth');
        const { getFbAuth } = await import('./firebase.js');
        await sendPasswordResetEmail(getFbAuth(), String(email).trim());
        return { success: true };
      }
      throw new Error('데모 버전에서는 비밀번호 재설정을 사용하지 않습니다.');
    },
    async resetPassword() {
      if (isFirestore()) return { success: true };
      throw new Error('데모 버전에서는 비밀번호 재설정을 사용하지 않습니다.');
    },
  };

  const integrations = {
    Core: {
      async UploadFile({ file }) {
        if (!file) throw new Error('파일이 없습니다.');
        const file_url = await fileToDataUrl(file);
        return { file_url, file_name: file.name, file_size: file.size };
      },
      async InvokeLLM() {
        return { output: 'AI 호출은 별도 키 연결이 필요합니다.' };
      },
    },
  };

  const functions = {
    async invoke(name, payload) {
      const mod = await import('./localFunctions.js');
      return mod.invokeLocalFunction(name, payload);
    },
  };

  const client = {
    entities: createDispatchingEntityProxy(currentUser),
    asServiceRole: { entities: createDispatchingEntityProxy(serviceActor) },
    auth,
    integrations,
    functions,
    __demo: {
      resetDb: async () => {
        if (isFirestore()) return resetFirestoreData();
        return resetDb();
      },
      getDemoRole,
      getDataMode,
      isFirestore,
      refreshCollections,
    },
  };

  return client;
}

let client = null;

export function getBase44() {
  if (!client) client = createLocalClient();
  return client;
}

export const base44 = getBase44();
export default base44;
