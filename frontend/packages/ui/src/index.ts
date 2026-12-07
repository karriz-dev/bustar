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
  SeriesDot,
  type SeriesDotProps,
  type SeriesKey,
  seriesBg,
} from "./components/_shared/series";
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
  AuthDivider,
  type DemoAccount,
  DemoAccountList,
  type DemoAccountListProps,
  GOOGLE_BUTTON_OPTIONS,
  GOOGLE_SIGNIN_NOTE,
  GoogleSignInSlot,
  type GoogleSignInSlotProps,
} from "./components/Auth/Auth";
export {
  Badge,
  type BadgeProps,
  type BadgeTone,
  DdayBadge,
  type DdayBadgeProps,
  EXAMPLE_EVENT_TEXT,
  FlagBadge,
  type FlagBadgeProps,
  type FlagKind,
  type RecruitPhase,
  recruitPhaseFromCode,
  type Scene,
  SceneBadge,
  type SceneBadgeProps,
  type SellThroughZone,
  sceneLabel,
  sellThroughZone,
  trancheZone,
  ZoneBadge,
  type ZoneBadgeProps,
} from "./components/Badge/Badge";
export {
  BottomNav,
  type BottomNavItem,
  type BottomNavProps,
} from "./components/BottomNav/BottomNav";
export { BottomSheet, type BottomSheetProps } from "./components/BottomSheet/BottomSheet";
export { BRAND_FILES, BRAND_PUBLIC_FILES } from "./components/Brand/brandFiles";
export {
  LOGO_ASPECT,
  LOGO_HEIGHTS,
  LOGO_MIN_HEIGHT,
  Logo,
  type LogoProps,
  type LogoSize,
  type LogoTone,
  type LogoVariant,
} from "./components/Brand/Logo";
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
export {
  EventCover,
  type EventCoverImage,
  type EventCoverProps,
} from "./components/EventCover/EventCover";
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
  FestivalReturnCard,
  type FestivalReturnCardProps,
  type FestivalReturnPart,
  NEXT_ROUND_NOTE_TEXT,
  NextRoundRight,
  type NextRoundRightProps,
} from "./components/FestivalReturn/FestivalReturn";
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
export {
  FINANCIAL_VIRTUAL_TEXT,
  type FinancialColumn,
  type FinancialItem,
  type FinancialRow,
  type FinancialRowKind,
  FinancialStatement,
  type FinancialStatementProps,
} from "./components/FinancialStatement/FinancialStatement";
export { IconButton, type IconButtonProps } from "./components/IconButton/IconButton";
export {
  IndicatorBar,
  type IndicatorBarProps,
  IndicatorGroup,
  type IndicatorGroupProps,
} from "./components/IndicatorBar/IndicatorBar";
export {
  IssueGateCard,
  type IssueGateCardProps,
  type IssueGateVerdict,
} from "./components/IssueGate/IssueGateCard";
export {
  KycBadge,
  type KycBadgeProps,
  type KycState,
  KycStatus,
  type KycStatusProps,
  kycStatus,
  toKycStatus,
} from "./components/Kyc/Kyc";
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
export {
  NOTIFICATION_TOAST_LIMIT,
  NOTIFICATION_TOAST_MS,
  NotificationBell,
  type NotificationBellProps,
  NotificationGroup,
  type NotificationGroupProps,
  NotificationItem,
  type NotificationItemProps,
  type NotificationTone,
  notificationTone,
} from "./components/Notification/Notification";
export {
  AccountSummaryCard,
  type AccountSummaryCardProps,
  PORTFOLIO_DETAIL_TEXT,
  PORTFOLIO_NOTICE_TEXT,
  PORTFOLIO_VKRW_TEXT,
} from "./components/Portfolio/AccountSummaryCard";
export {
  HoldingPnl,
  HoldingValuation,
  type HoldingValuationData,
  type ValuationBasis,
  valuationBasisText,
} from "./components/Portfolio/HoldingValuation";
export {
  formatPnl,
  type PnlDirection,
  type PnlFormatOptions,
  type PnlKind,
  PnlValue,
  type PnlValueProps,
  pnlDirection,
} from "./components/Portfolio/Pnl";
export { ProgressBar, type ProgressBarProps } from "./components/ProgressBar/ProgressBar";
export {
  RadioCardGroup,
  type RadioCardGroupProps,
  type RadioCardOption,
} from "./components/RadioCard/RadioCardGroup";
export { ReconcileSummary, type ReconcileSummaryProps } from "./components/Reconcile/Reconcile";
export {
  SellThroughRiskBar,
  type SellThroughRiskBarProps,
  TRANCHE_ZONE_LABELS,
} from "./components/RiskBar/SellThroughRiskBar";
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
  SENSITIVITY_UNIT_TEXT,
  type SensitivityRow,
  SensitivityTable,
  type SensitivityTableProps,
  type SensitivityTag,
} from "./components/Sensitivity/SensitivityTable";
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
  SHARE_REWARD_TEXT,
  ShareLinkCard,
  type ShareLinkCardProps,
} from "./components/Share/ShareLinkCard";
export {
  Sidebar,
  type SidebarGroup,
  type SidebarItem,
  type SidebarProps,
} from "./components/Sidebar/Sidebar";
export { Slider, type SliderProps } from "./components/Slider/Slider";
export {
  SPLASH_ERROR_TEXT,
  SPLASH_FADE_MS,
  SPLASH_MIN_MS,
  SPLASH_NOTICE_TEXT,
  SplashScreen,
  type SplashScreenProps,
} from "./components/Splash/SplashScreen";
export { StatTile, type StatTileProps, WITHHELD_TEXT } from "./components/StatTile/StatTile";
export {
  type StepItem,
  StepList,
  type StepListProps,
  type StepState,
  stepState,
} from "./components/StepList/StepList";
export {
  BASELINE_NOTE_TEXT,
  BASELINE_UPSIDE_CYCLE_TEXT,
  BaselineUpside,
  type BaselineUpsideProps,
  type FundingTone,
  type LayerFunding,
  type LayerSpec,
} from "./components/Structure/BaselineUpside";
export {
  TRANCHE_LOSS_TEXT,
  TrancheBar,
  type TrancheBarProps,
  TrancheCard,
  type TrancheCardProps,
  type TrancheKey,
  type TrancheSlice,
  trancheName,
} from "./components/Structure/Tranche";
export {
  WaterfallBar,
  type WaterfallBarProps,
  type WaterfallExtra,
  type WaterfallKey,
  type WaterfallSegment,
  waterfallPart,
} from "./components/Structure/Waterfall";
export {
  allocationMethodLabel,
  checkSubscriptionUnits,
  SubscriptionCard,
  type SubscriptionCardProps,
  SubscriptionForm,
  type SubscriptionFormProps,
  SubscriptionSheet,
  type SubscriptionSheetProps,
  type SubscriptionState,
  type SubscriptionUnitsCheck,
  subscriptionStatus,
  toSubscriptionStatus,
} from "./components/Subscription/Subscription";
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
  checkTransfer,
  isSolanaAddress,
  type TransferAsset,
  type TransferCheck,
  TransferForm,
  type TransferFormProps,
  type TransferRecipientSuggestion,
  TransferSheet,
  type TransferSheetProps,
} from "./components/Transfer/TransferSheet";
export {
  DRAWDOWN_COSIGN_TEXT,
  type DrawdownEvidence,
  type DrawdownStatus,
  type DrawdownStep,
  DrawdownSteps,
  type DrawdownStepsProps,
  drawdownStatus,
} from "./components/Trust/DrawdownSteps";
export {
  FUND_FLOW_STEPS,
  FundFlow,
  type FundFlowKey,
  type FundFlowProps,
  type FundFlowStep,
} from "./components/Trust/FundFlow";
export {
  MakerChecker,
  type MakerCheckerParty,
  type MakerCheckerProps,
  type MakerCheckerStatus,
} from "./components/Trust/MakerChecker";
export {
  TRUST_CHANNEL_TEXT,
  type TrustChannel,
  TrustChannelTag,
  type TrustChannelTagProps,
} from "./components/Trust/TrustChannelTag";
export {
  TrustLedger,
  type TrustLedgerEntry,
  type TrustLedgerProps,
  type TrustLedgerSummary,
} from "./components/Trust/TrustLedger";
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
export {
  CUSTODIAL_WALLET_TEXT,
  CustodialWalletNotice,
  type CustodialWalletNoticeProps,
  DEMO_WALLET_TEXT,
  type HoldingBasis,
  HoldingRow,
  type HoldingRowProps,
  SignatureLine,
  type SignatureLineProps,
  toWalletState,
  VkrwBalance,
  type VkrwBalanceProps,
  WalletCard,
  type WalletCardProps,
  type WalletState,
} from "./components/Wallet/Wallet";
export { cx } from "./utils/cx";
export {
  type EokOptions,
  formatCount,
  formatDday,
  formatEok,
  formatPercent,
  formatShares,
  formatSignedPercent,
  formatVkrw,
  formatWon,
  type PercentOptions,
  shortenAddress,
  type WonOptions,
} from "./utils/format";
