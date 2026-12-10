import { useEffect, useState } from 'react';
import { isAiTutorEnabled, onAiTutorSettingsChange } from '@/lib/aiTutor';

/**
 * useAiTutorSetting — 원장님이 켜고 끈 "AI 아바타 튜터" 프리미엄 기능 상태.
 * 학생 메뉴·공개 사이트 체험·원장님 콘솔이 같은 값을 즉시 공유한다.
 */
export default function useAiTutorSetting(academyId) {
  const [enabled, setEnabled] = useState(() => isAiTutorEnabled(academyId));

  useEffect(() => {
    setEnabled(isAiTutorEnabled(academyId));
    return onAiTutorSettingsChange(() => setEnabled(isAiTutorEnabled(academyId)));
  }, [academyId]);

  return enabled;
}
