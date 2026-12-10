/**
 * base44Client.js — Base44 없이 동작하는 독립(Standalone) 클라이언트.
 *
 * Base44 SDK와 동일한 표면을 로컬 구현으로 제공한다.
 *   base44.entities.<Name>.list / filter / get / create / update / delete
 *   base44.asServiceRole.entities.<Name>...
 *   base44.auth.me / logout / redirectToLogin / loginViaEmailPassword ...
 *   base44.integrations.Core.UploadFile
 *   base44.functions.invoke(name, payload)  ← base44/functions/* 를 브라우저에서 그대로 실행
 *
 * 네트워크 호출은 전혀 없다. 데이터는 src/api/demoDb.js (localStorage + 시드)에 저장된다.
 */
import { createEntityProxy, resetDb } from './demoDb.js';
import {
  currentUser,
  getDemoRole,
  setUserByEmail,
  setDemoRoleKey,
  logoutAndGo,
  navigate,
} from './localSession.js';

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

function createLocalClient() {
  const serviceActor = () => ({ id: 'service', email: 'system@playon.local' });

  const auth = {
    async me() {
      await sleep(30);
      return currentUser();
    },
    async isAuthenticated() {
      return !!currentUser();
    },
    async loginViaEmailPassword(email) {
      await sleep(60);
      const user = setUserByEmail(email);
      if (!user) {
        throw new Error(
          '등록된 계정을 찾을 수 없습니다. 데모 계정: hq@playon.kr · owner@ace-english.kr · jueun.park@ace-english.kr'
        );
      }
      return user;
    },
    async loginWithProvider(_provider, returnTo) {
      setDemoRoleKey('hq');
      const target = returnTo && returnTo !== '/' ? returnTo : '/hq/dashboard';
      navigate(target);
      return currentUser();
    },
    setToken() {
      return true;
    },
    async logout(url) {
      const target = typeof url === 'string' && url.includes('/login') ? '/login' : '/login';
      logoutAndGo(target);
      return true;
    },
    redirectToLogin() {
      navigate('/login');
    },
    async register() {
      throw new Error('데모 버전에서는 회원가입이 비활성화되어 있습니다. 우측 하단 데모 역할 전환을 이용해 주세요.');
    },
    async verifyOtp() {
      throw new Error('데모 버전에서는 이메일 인증을 사용하지 않습니다.');
    },
    async resendOtp() {
      throw new Error('데모 버전에서는 이메일 인증을 사용하지 않습니다.');
    },
    async resetPasswordRequest() {
      throw new Error('데모 버전에서는 비밀번호 재설정을 사용하지 않습니다.');
    },
    async resetPassword() {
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
        return { output: '데모 모드에서는 AI 호출을 지원하지 않습니다.' };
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
    entities: createEntityProxy(currentUser),
    asServiceRole: { entities: createEntityProxy(serviceActor) },
    auth,
    integrations,
    functions,
    __demo: {
      resetDb,
      getDemoRole,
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
