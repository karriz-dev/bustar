import type { LinkComponentProps } from "@bustar/ui";
import { Link } from "react-router";

/**
 * @bustar/ui 의 안쪽 링크(ButtonLink · BottomNav · Sidebar · EventCard · AppLink)를 라우터로 — href → to
 * 얇은 감싸개(design.md 13장). 뿌리 라우트에서 `<UIProvider linkComponent={RouterLink}>` 로 넘긴다.
 */
export function RouterLink({ href, ref, ...rest }: LinkComponentProps) {
  return <Link ref={ref} to={href} {...rest} />;
}
