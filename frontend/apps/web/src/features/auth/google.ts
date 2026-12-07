import { GOOGLE_BUTTON_OPTIONS } from "@bustar/ui";
import { useEffect, useRef, useState } from "react";

/*
 * Google Identity Services(GIS) — 공식 "Google 로 로그인" 단추는 Google 스크립트가 그린다(다시 그리지 않는다, design.md 12.8).
 * 받은 ID 토큰(credential)을 그대로 백엔드 POST /auth/google 로 넘긴다 — 검증(서명 · aud · iss · exp · email_verified)은 서버.
 * 스크립트는 Google 로그인이 켜졌을 때(/public/config google.enabled)만 불러온다(첫 화면을 가볍게).
 * 웹뷰 메모: 공식 단추는 Google 이 팝업 · FedCM 으로 연다. 앱 안 웹뷰가 막으면 "데모 투자자로 둘러보기"가 남는다.
 */

const GIS_SRC = "https://accounts.google.com/gsi/client";

interface CredentialResponse {
  credential: string;
}

interface GoogleAccountsId {
  initialize(config: {
    client_id: string;
    callback: (response: CredentialResponse) => void;
    use_fedcm_for_button?: boolean;
    cancel_on_tap_outside?: boolean;
  }): void;
  renderButton(parent: HTMLElement, options: Record<string, string | number>): void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleAccountsId } };
  }
}

let loading: Promise<GoogleAccountsId> | null = null;
/** initialize 는 client ID 마다 한 번(여러 번 부르면 GSI 가 경고한다 — 로그인 화면에 다시 올 때 · StrictMode) */
let initializedFor: string | null = null;
/** 지금 그려진 단추의 받는 쪽 — 단추가 다시 그려지면 바뀐다 */
let activeCallback: ((idToken: string) => void) | null = null;

function loadGis(): Promise<GoogleAccountsId> {
  const ready = window.google?.accounts?.id;
  if (ready) return Promise.resolve(ready);
  if (loading) return loading;
  loading = new Promise<GoogleAccountsId>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = GIS_SRC;
    s.async = true;
    s.onload = () => {
      const id = window.google?.accounts?.id;
      if (id) resolve(id);
      else reject(new Error("GIS 를 읽지 못했습니다"));
    };
    s.onerror = () => {
      loading = null;
      s.remove();
      reject(new Error("GIS 를 불러오지 못했습니다"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export type GoogleButtonState = "loading" | "ready" | "error";

/** 공식 단추를 slotRef 자리에 그린다. clientId 가 없으면(설정 없음) 아무것도 하지 않는다 */
export function useGoogleButton(
  clientId: string | undefined,
  onCredential: (idToken: string) => void,
  /** GIS renderButton 값 바꾸기(예: text "continue_with" — "Google 계정으로 계속하기"). 그림 · 색은 Google 이 그린다 */
  overrides?: Partial<Record<keyof typeof GOOGLE_BUTTON_OPTIONS, string>>,
) {
  const options = useRef(overrides);
  options.current = overrides;
  const slotRef = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential);
  callback.current = onCredential;
  const [state, setState] = useState<GoogleButtonState>("loading");

  useEffect(() => {
    if (!clientId) return;
    let alive = true;
    setState("loading");
    const mine = (idToken: string) => callback.current(idToken);
    loadGis()
      .then((gis) => {
        const el = slotRef.current;
        if (!alive || !el) return;
        if (initializedFor !== clientId) {
          gis.initialize({
            client_id: clientId,
            callback: (r) => activeCallback?.(r.credential),
            use_fedcm_for_button: true,
            cancel_on_tap_outside: true,
          });
          initializedFor = clientId;
        }
        activeCallback = mine;
        gis.renderButton(el, {
          ...GOOGLE_BUTTON_OPTIONS,
          ...options.current,
          width: Math.min(400, el.clientWidth || 320),
        });
        setState("ready");
      })
      .catch(() => {
        if (alive) setState("error");
      });
    return () => {
      alive = false;
      if (activeCallback === mine) activeCallback = null;
    };
  }, [clientId]);

  return { slotRef, state };
}
