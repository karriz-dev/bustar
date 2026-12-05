import {
  type AnchorHTMLAttributes,
  type ComponentType,
  createContext,
  forwardRef,
  type ReactNode,
  type Ref,
  useContext,
} from "react";

/** 앱이 넘기는 링크 컴포넌트가 받는 속성 — `<a>` 속성 + href(필수) + ref */
export interface LinkComponentProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  ref?: Ref<HTMLAnchorElement>;
}

/** 라우터 링크(예: react-router 의 Link 를 href → to 로 감싼 것) */
export type LinkComponent = ComponentType<LinkComponentProps>;

const LinkContext = createContext<LinkComponent | null>(null);

export interface UIProviderProps {
  /**
   * 안쪽 이동에 쓸 링크 컴포넌트. 주면 ButtonLink · BottomNav · Sidebar · EventCard · AppLink 의
   * 안쪽 링크가 이것으로 그려져 문서를 새로 받지 않는다(SPA 이동). 없으면 평범한 <a>.
   */
  linkComponent?: LinkComponent;
  children?: ReactNode;
}

/** @bustar/ui 설정 — 앱 뿌리에 한 번. design.md 7.1 「UIProvider · AppLink」 */
export function UIProvider({ linkComponent, children }: UIProviderProps) {
  return <LinkContext value={linkComponent ?? null}>{children}</LinkContext>;
}

/** 주입된 링크 컴포넌트(없으면 null) */
export function useLinkComponent(): LinkComponent | null {
  return useContext(LinkContext);
}

/** 라우터에 맡기지 않을 주소: 바깥 주소(https: · mailto: · //) · 같은 쪽 #앵커 */
export function isPlainHref(href: string): boolean {
  return /^([a-z][a-z\d+.-]*:|\/\/|#)/i.test(href);
}

export interface LinkBaseProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  /** 없으면 주소 없는 <a>(자리 표시) */
  href?: string;
  /** 새 창(예매처 · 탐색기) — 늘 평범한 <a target="_blank"> */
  external?: boolean;
}

/**
 * 라이브러리 안의 링크 바탕(내보내지 않음 — 쓰는 쪽은 AppLink).
 * 안쪽 이동이면 주입된 컴포넌트, external · 바깥 주소 · #앵커 · download 면 <a>.
 */
export const LinkBase = forwardRef<HTMLAnchorElement, LinkBaseProps>(function LinkBase(
  { href, external = false, ...rest },
  ref,
) {
  const Injected = useLinkComponent();
  if (external) {
    return <a ref={ref} href={href} target="_blank" rel="noreferrer noopener" {...rest} />;
  }
  if (
    Injected &&
    href !== undefined &&
    !isPlainHref(href) &&
    rest.download === undefined &&
    !rest.target
  ) {
    return <Injected ref={ref} href={href} {...rest} />;
  }
  return <a ref={ref} href={href} {...rest} />;
});

export interface AppLinkProps extends LinkBaseProps {
  children?: ReactNode;
}

/**
 * 모양 없는 링크. 안쪽 주소는 주입된 라우터 링크로(SPA 이동), external 은 새 창 + 낭독기 "(새 창)".
 * 바깥 링크 아이콘은 쓰는 쪽이 붙인다(글자 링크 · 목록 줄 모양이 저마다 달라서).
 */
export const AppLink = forwardRef<HTMLAnchorElement, AppLinkProps>(function AppLink(
  { external = false, children, ...rest },
  ref,
) {
  return (
    <LinkBase ref={ref} external={external} {...rest}>
      {children}
      {external && <span className="sr-only">(새 창)</span>}
    </LinkBase>
  );
});
