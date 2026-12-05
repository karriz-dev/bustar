/**
 * @bustar/ui — BUSTAR 컴포넌트 라이브러리. 기준은 /workspace/bustar/design.md.
 * 값과 이벤트만 받는다(업무 로직 · API 호출 없음). 스타일은 앱 CSS 에서:
 *   @import "tailwindcss";
 *   @import "@bustar/ui/styles.css";
 */

export {
  MARKERS_WITHHELD_TEXT,
  type Marker,
  type MarkerTone,
  WithheldMarkersNote,
} from "./components/_shared/markers";
export {
  type AdClass,
  AdReviewItem,
  type AdReviewItemProps,
  adClass,
  toAdClass,
} from "./components/AdReview/AdReview";
export {
  Alert,
  type AlertProps,
  type AlertVariant,
  DataNotice,
  type DataNoticeProps,
} from "./components/Alert/Alert";
export { AppHeader, type AppHeaderProps } from "./components/AppHeader/AppHeader";
export {
  ApprovalItem,
  type ApprovalItemProps,
  type ApprovalStatus,
  approvalStatus,
} from "./components/Approval/Approval";
export {
  Badge,
  type BadgeProps,
  type BadgeTone,
  DdayBadge,
  type DdayBadgeProps,
  FlagBadge,
  type FlagBadgeProps,
  type FlagKind,
  type RecruitPhase,
  type Scene,
  SceneBadge,
  type SceneBadgeProps,
  type SellThroughZone,
  sceneLabel,
  sellThroughZone,
  ZoneBadge,
  type ZoneBadgeProps,
} from "./components/Badge/Badge";
export {
  BottomNav,
  type BottomNavItem,
  type BottomNavProps,
} from "./components/BottomNav/BottomNav";
export { BottomSheet, type BottomSheetProps } from "./components/BottomSheet/BottomSheet";
export { Wordmark } from "./components/Brand/Wordmark";
export {
  Button,
  ButtonLink,
  type ButtonLinkProps,
  type ButtonProps,
  type ButtonSize,
  type ButtonVariant,
  buttonClass,
} from "./components/Button/Button";
export { Card, CardHeader, type CardHeaderProps, type CardProps } from "./components/Card/Card";
export {
  type ChainCheckState,
  type ChainErrorLayer,
  ChainRejection,
  type ChainRejectionProps,
  type ChainRejectionText,
  describeChainRejection,
} from "./components/ChainRejection/ChainRejection";
export { Checkbox, type CheckboxProps } from "./components/Checkbox/Checkbox";
export {
  Checklist,
  ChecklistItem,
  type ChecklistItemProps,
  type ChecklistProps,
  type ChecklistStatus,
  ChecklistSummary,
  type ChecklistSummaryProps,
  checklistStatus,
  toChecklistStatus,
} from "./components/Checklist/Checklist";
export {
  ConfirmDialog,
  type ConfirmDialogProps,
  Dialog,
  type DialogProps,
} from "./components/Dialog/Dialog";
export {
  DiffBlock,
  type DiffBlockProps,
  DiffLine,
  type DiffLineKind,
  type DiffLineProps,
  DiffMark,
  DiffSection,
  type DiffSectionProps,
} from "./components/Diff/Diff";
export {
  EventCard,
  type EventCardFact,
  type EventCardProps,
} from "./components/EventCard/EventCard";
export { EventCover, type EventCoverProps } from "./components/EventCover/EventCover";
export {
  EmptyState,
  type EmptyStateProps,
  Skeleton,
  Spinner,
  Toast,
  type ToastProps,
  type ToastTone,
  ToastViewport,
  type ToastViewportProps,
} from "./components/Feedback/Feedback";
export {
  Field,
  type FieldProps,
  Input,
  type InputProps,
  Select,
  type SelectProps,
  Textarea,
  type TextareaProps,
} from "./components/Field/Field";
export { IconButton, type IconButtonProps } from "./components/IconButton/IconButton";
export {
  IndicatorBar,
  type IndicatorBarProps,
  IndicatorGroup,
  type IndicatorGroupProps,
} from "./components/IndicatorBar/IndicatorBar";
export {
  AppLink,
  type AppLinkProps,
  isPlainHref,
  type LinkComponent,
  type LinkComponentProps,
  UIProvider,
  type UIProviderProps,
  useLinkComponent,
} from "./components/Link/Link";
export { ProgressBar, type ProgressBarProps } from "./components/ProgressBar/ProgressBar";
export { ReconcileSummary, type ReconcileSummaryProps } from "./components/Reconcile/Reconcile";
export {
  type RiskDisclosureState,
  RiskSummary,
  type RiskSummaryDisclosedProps,
  type RiskSummaryPendingProps,
  type RiskSummaryProps,
} from "./components/RiskSummary/RiskSummary";
export { ScoreDial, type ScoreDialProps, type ScoreGrade } from "./components/ScoreDial/ScoreDial";
export {
  SellThroughChart,
  type SellThroughChartProps,
  type SellThroughPoint,
} from "./components/SellThroughChart/SellThroughChart";
export {
  type SettlementBurn,
  type SettlementPayout,
  type SettlementRow,
  SettlementSummary,
  type SettlementSummaryProps,
  type SettlementTx,
  VIRTUAL_CURRENCY_TEXT,
  VirtualCurrencyNotice,
  type VirtualCurrencyNoticeProps,
} from "./components/Settlement/Settlement";
export {
  Sidebar,
  type SidebarGroup,
  type SidebarItem,
  type SidebarProps,
} from "./components/Sidebar/Sidebar";
export { Slider, type SliderProps } from "./components/Slider/Slider";
export { StatTile, type StatTileProps, WITHHELD_TEXT } from "./components/StatTile/StatTile";
export {
  Table,
  type TableProps,
  TBody,
  TD,
  type TDProps,
  TH,
  THead,
  type THProps,
  TR,
  type TRProps,
} from "./components/Table/Table";
export {
  panelId,
  type TabItem,
  TabPanel,
  type TabPanelProps,
  Tabs,
  type TabsProps,
  tabId,
} from "./components/Tabs/Tabs";
export { Toggle, type ToggleProps } from "./components/Toggle/Toggle";
export {
  ChainAddress,
  type ChainAddressProps,
  CopyButton,
  type CopyButtonProps,
  ExplorerLink,
  NetworkTag,
  REPEATED_NOTICE,
  REPLAY_NOTICE,
  TxSignature,
  type TxSignatureProps,
  type TxSource,
  type TxStatus,
  txStatus,
} from "./components/TxSignature/TxSignature";
export { cx } from "./utils/cx";
export {
  formatCount,
  formatDday,
  formatPercent,
  formatShares,
  formatVkrw,
  formatWon,
  type PercentOptions,
  shortenAddress,
  type WonOptions,
} from "./utils/format";
