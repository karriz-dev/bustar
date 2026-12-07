import type { KycState, WalletState } from "@bustar/ui";
import { Gallery } from "./gallery/Gallery";
import { ConsoleAllocation, ConsoleKyc } from "./screens/ConsoleInvestors";
import { ConsoleLogin } from "./screens/ConsoleLogin";
import { ConsoleScore } from "./screens/ConsoleScore";
import { ConsoleSettle } from "./screens/ConsoleSettle";
import { ConsoleStructure } from "./screens/ConsoleStructure";
import { ConsoleTrust, type TrustScreen } from "./screens/ConsoleTrust";
import { InvestorLogin, InvestorOnboard, type LoginSheet } from "./screens/InvestorAccount";
import { InvestorBrf27 } from "./screens/InvestorBrf27";
import {
  type ArrivalDemo,
  InvestorArrival,
  InvestorNotifications,
  type NotificationsDemo,
} from "./screens/InvestorNotifications";
import { InvestorBooking, InvestorPortfolio } from "./screens/InvestorPortfolio";
import { InvestorSplash, type SplashDemo } from "./screens/InvestorSplash";
import { InvestorWallet, type TransferDemo } from "./screens/InvestorWallet";
import { InvestorWave27 } from "./screens/InvestorWave27";

function pick<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** ?screen=… 은 화면 조합 예를 전체 화면으로, 그 밖은 갤러리.
 *  investor-brf(&risk=pending · &image=off — BRF-27 덱 v7, 12.2) · console-structure(12.17)
 *  console-trust(&view=ledger|drawdown|settlement · &role=trustee|issuer — D-49, 12.19) · console-login(12.8)
 *  splash(&state=boot|loading|error — 앱 시작 12.15)
 *  investor(&risk=pending · &sheet=form|applied) · investor-login(&google=off · &sheet=demo|about) · investor-onboard(&state=creating|ready|failed|limited)
 *  investor-wallet(&kyc=none|pending|verified|rejected|revoked · &sheet=form|rejected|frozen|success)
 *  investor-portfolio(&tab=hold|subs · &step=applied|allocated · &pnl=profit|loss — D-35) · investor-booking(&done=1)
 *  investor-notifications(&state=list|empty|loading|error) · investor-arrival(&on=wallet|event · &hold=0 — 도착 토스트 12.16)
 *  console · settle · console-kyc(&confirm=1) · console-allocation(&role=broker|operator)
 *  ?theme=light 는 라이트(예비) 테마로 연다 */
export function App() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("theme") === "light") document.documentElement.dataset.theme = "light";
  const screen = params.get("screen");
  const get = (k: string) => params.get(k);
  switch (screen) {
    case "investor-brf":
      return (
        <InvestorBrf27
          riskState={get("risk") === "pending" ? "pending" : "disclosed"}
          image={get("image") === "off" ? "off" : "on"}
        />
      );
    case "console-structure":
      return <ConsoleStructure />;
    case "console-trust":
      return (
        <ConsoleTrust
          view={pick<TrustScreen>(get("view"), ["ledger", "drawdown", "settlement"], "drawdown")}
          role={pick(get("role"), ["trustee", "issuer"] as const, "trustee")}
        />
      );
    case "console-login":
      return <ConsoleLogin />;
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
      return (
        <InvestorLogin
          google={get("google") !== "off"}
          sheet={pick<LoginSheet>(get("sheet"), ["none", "demo", "about"], "none")}
        />
      );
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
          tab={pick(get("tab"), ["hold", "subs"] as const, "hold")}
          step={pick(get("step"), ["applied", "allocated"] as const, "allocated")}
          pnl={get("pnl") === "loss" ? "loss" : "profit"}
        />
      );
    case "investor-notifications":
      return (
        <InvestorNotifications
          state={pick<NotificationsDemo>(
            get("state"),
            ["list", "empty", "loading", "error"],
            "list",
          )}
        />
      );
    case "investor-arrival":
      return <InvestorArrival on={pick<ArrivalDemo>(get("on"), ["wallet", "event"], "wallet")} />;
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
