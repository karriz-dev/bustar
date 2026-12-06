import type { KycState, WalletState } from "@bustar/ui";
import { Gallery } from "./gallery/Gallery";
import { ConsoleAllocation, ConsoleKyc } from "./screens/ConsoleInvestors";
import { ConsoleScore } from "./screens/ConsoleScore";
import { ConsoleSettle } from "./screens/ConsoleSettle";
import { InvestorLogin, InvestorOnboard } from "./screens/InvestorAccount";
import { InvestorBooking, InvestorPortfolio } from "./screens/InvestorPortfolio";
import { InvestorSplash, type SplashDemo } from "./screens/InvestorSplash";
import { InvestorWallet, type TransferDemo } from "./screens/InvestorWallet";
import { InvestorWave27 } from "./screens/InvestorWave27";

function pick<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** ?screen=… 은 화면 조합 예를 전체 화면으로, 그 밖은 갤러리.
 *  splash(&state=boot|loading|error — 앱 시작 12.15)
 *  investor(&risk=pending · &sheet=form|applied) · investor-login(&google=off) · investor-onboard(&state=creating|ready|failed|limited)
 *  investor-wallet(&kyc=none|pending|verified|rejected|revoked · &sheet=form|rejected|frozen|success)
 *  investor-portfolio(&tab=hold|subs · &step=applied|allocated) · investor-booking(&done=1)
 *  console · settle · console-kyc(&confirm=1) · console-allocation(&role=broker|operator)
 *  ?theme=light 는 라이트(예비) 테마로 연다 */
export function App() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("theme") === "light") document.documentElement.dataset.theme = "light";
  const screen = params.get("screen");
  const get = (k: string) => params.get(k);
  switch (screen) {
    case "investor":
      return (
        <InvestorWave27
          riskState={get("risk") === "pending" ? "pending" : "disclosed"}
          sheet={pick(get("sheet"), ["none", "form", "applied"] as const, "none")}
        />
      );
    case "splash":
      return (
        <InvestorSplash
          demo={pick<SplashDemo>(get("state"), ["boot", "loading", "error"], "boot")}
        />
      );
    case "investor-login":
      return <InvestorLogin google={get("google") !== "off"} />;
    case "investor-onboard":
      return (
        <InvestorOnboard
          state={pick<WalletState>(
            get("state"),
            ["creating", "ready", "failed", "limited"],
            "creating",
          )}
        />
      );
    case "investor-wallet":
      return (
        <InvestorWallet
          kyc={pick<KycState>(
            get("kyc"),
            ["none", "pending", "verified", "rejected", "revoked"],
            "verified",
          )}
          sheet={pick<TransferDemo>(
            get("sheet"),
            ["none", "form", "rejected", "frozen", "success"],
            "none",
          )}
        />
      );
    case "investor-portfolio":
      return (
        <InvestorPortfolio
          tab={pick(get("tab"), ["hold", "subs"] as const, "subs")}
          step={pick(get("step"), ["applied", "allocated"] as const, "allocated")}
        />
      );
    case "investor-booking":
      return <InvestorBooking done={get("done") === "1"} />;
    case "console":
      return <ConsoleScore />;
    case "settle":
      return <ConsoleSettle />;
    case "console-kyc":
      return <ConsoleKyc confirm={get("confirm") === "1"} />;
    case "console-allocation":
      return <ConsoleAllocation role={get("role") === "broker" ? "broker" : "operator"} />;
    default:
      return <Gallery />;
  }
}
