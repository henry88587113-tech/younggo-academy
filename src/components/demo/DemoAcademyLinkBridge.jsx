import { useEffect } from 'react';
import { useSearchParams, useLocation } from 'react-router-dom';
import {
  getDemoRoleKey,
  setDemoRoleKey,
  findDemoOwnerRoleByAcademyCode,
} from '@/api/localSession';

/**
 * DemoAcademyLinkBridge
 * 가맹 승인 창에서 복사해 준 원장님 콘솔 링크 (#/academy/dashboard?academy={code}) 를
 * 이 데모 빌드에서도 그대로 열 수 있게 해 준다.
 *
 * 데모에는 실제 로그인 공급자가 없으므로, 주소의 academy 코드가 '그 학원 원장' 데모 계정과
 * 연결되면 데모 역할만 그 계정으로 바꾼다. (실서비스 연결 시 이 컴포넌트는 필요 없다)
 */
export default function DemoAcademyLinkBridge() {
  const [params] = useSearchParams();
  const location = useLocation();
  const academyCode = params.get('academy');

  useEffect(() => {
    if (!academyCode) return;
    const role = findDemoOwnerRoleByAcademyCode(academyCode);
    if (!role) return;
    if (getDemoRoleKey() === role.key) return;
    setDemoRoleKey(role.key);
    // 세션 역할이 바뀌면 학원 컨텍스트를 다시 계산해야 하므로 한 번 새로고침한다.
    // (같은 주소라 academy 파라미터는 유지되고, 두 번째 로드에서는 역할이 이미 맞아 반복되지 않는다)
    if (typeof window !== 'undefined') window.location.reload();
  }, [academyCode, location.pathname]);

  return null;
}
