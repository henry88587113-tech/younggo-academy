import { createContext, useContext } from "react";

// GameRunner 가 제공하는 튜토리얼 손잡이 — 게임 상단 [?] 버튼이 이걸 읽는다.
// 값: { hasTutorial, openTutorial(), helpLabel } | null (튜토리얼이 없는 게임일 때)
export const TutorialContext = createContext(null);

export function useTutorial() {
  return useContext(TutorialContext);
}
