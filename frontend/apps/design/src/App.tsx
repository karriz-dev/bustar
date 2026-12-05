import { Gallery } from "./gallery/Gallery";
import { ConsoleScore } from "./screens/ConsoleScore";
import { ConsoleSettle } from "./screens/ConsoleSettle";
import { InvestorWave27 } from "./screens/InvestorWave27";

/** ?screen=investor · ?screen=console · ?screen=settle(S8 · S9) 은 화면 조합 예를 전체 화면으로, 그 밖은 갤러리.
 *  ?screen=investor&risk=pending 은 증권신고서 승인 전(D-24) 상태.
 *  ?theme=light 는 라이트(예비) 테마로 연다 */
export function App() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("theme") === "light") document.documentElement.dataset.theme = "light";
  const screen = params.get("screen");
  if (screen === "investor")
    return (
      <InvestorWave27 riskState={params.get("risk") === "pending" ? "pending" : "disclosed"} />
    );
  if (screen === "console") return <ConsoleScore />;
  if (screen === "settle") return <ConsoleSettle />;
  return <Gallery />;
}
