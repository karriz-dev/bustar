// Package seed 는 데모 시드(가상 데이터)다: 데모 계정 7개, BRF-27(덱 v7 — 부산국제록페스티벌 2027 글로벌 스테이지),
// BIFF-27(오픈 예정). 예전 WAVE-27 · 영도 팝업 입력(Wave27Input · YeongdoInput)은 규칙 시험용으로만 남는다.
//
// 수치의 정본은 덱 v7(docs/source/pitch_deck_v7.txt · deck_v7_simulator.js, D-36)이다. 현지 사실 · 소개문은
// docs/research/brf/demo-data.md(bustar-busan-research). seed_test.go 가 같은지 확인한다.
// 데모 리셋(BUSTAR_DEMO=1)은 종목을 지우고 이 값으로 다시 넣는다. ID 는 고정이라 리셋 뒤에도 같다.
package seed

import (
	"time"

	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/festival"
	"github.com/karriz-dev/bustar/backend/internal/score"
)

// User 는 데모 계정이다. 비밀번호는 모두 같은 공개 값(config.DemoPassword)이다.
type User struct {
	ID          string
	Username    string
	DisplayName string
	Role        domain.Role
	KYC         domain.KYCStatus
	WalletLabel string // docs/chain-api.md 의 지갑 이름(issuer · investor-a …)
	PublicKey   string // 그 지갑의 devnet 공개키(chain-api.md §1.1 — 공개 정보). 지갑이 없으면 ""
}

// Event 는 시드 종목이다.
type Event struct {
	ID            string
	Code          string
	Name          string
	Scene         string // FESTIVAL · STAGE · POP_UP
	VenueName     string
	StartsOn      time.Time
	EndsOn        time.Time
	LiquidationOn time.Time
	Summary       string
	Status        domain.Status
	Input         score.Input       // 지금 입력(InputVersion 판)
	Profile       *festival.Profile // 축제(v7) 종목 설명(events.profile) — 예전 종목 nil
	InputVersion  int               // 0 이면 1
	Runs          []Run             // 시드할 때 함께 남기는 채점 기록(오래된 것부터)
	// SeedSubscriptions 는 Status 가 청약 · 배정일 때 함께 넣는 시드 청약이다(프리셋 subscription).
	SeedSubscriptions []SubscriptionSeed
	// WithFilings 면 마지막 구조 설계 기록을 근거로 신고서 판 · 광고 심사 기록을 함께 넣는다(store.SeedFilingsFor · SeedAdReviewsFor)
	// (프리셋 approved · subscription — 승인된 판이 있어야 콘솔 ③ · ⑤ · 공개 신고서가 빈칸이 아니다).
	WithFilings bool
}

// SubscriptionSeed 는 시드 청약 한 건이다(가상).
type SubscriptionSeed struct {
	UserID string
	Units  int64
}

// Subscriptions 는 시드 종목의 청약을 열 때 넣는 시드 청약이다(BRF-27 만): 투자자 A 65주 — 1.3배 안분으로 50주 ·
// 50만 원(덱 10장 "보유 50주 · 50만 원", 데모 반드시 경로).
func Subscriptions(eventID string) []SubscriptionSeed {
	if eventID != EventBRF27 {
		return nil
	}
	return []SubscriptionSeed{{UserID: UserInvestorA, Units: 65}}
}

// VirtualDemandBp 는 시드 종목의 목표 경쟁률이다(bp, 0 = 가상 청약 없음). BRF-27 은 초과청약 1.3배 —
// 배정 요청 때 가상 청약(다른 채널 · 모의)이 청약 합계를 모집 주수 × 1.3 으로 맞춘다.
func VirtualDemandBp(eventID string) int64 {
	if eventID == EventBRF27 {
		return 13000
	}
	return 0
}

// VirtualSubscribers 는 가상 청약자 수(표시용)다.
func VirtualSubscribers(eventID string) int {
	if eventID == EventBRF27 {
		return 12480
	}
	return 0
}

// Run 은 시드 채점 기록이다. 점수는 시드가 정하지 않는다 — 넣을 때 룰 엔진(score.Score)이 채점한다.
type Run struct {
	Kind          string // base · structured
	InputVersion  int
	Input         score.Input
	Reinforcement *score.Reinforcement // structured 일 때 적용한 보강 토글
}

// Preset 은 데모 리셋의 시작 상태다.
type Preset string

// 시작 상태.
const (
	// PresetDefault 는 기본: BRF-27 등록 · BIFF-27 등록(오픈 예정).
	PresetDefault Preset = "default"
	// PresetApproved 는 BRF-27 을 승인(⑤) 상태로 둔다: 기본 채점(입력 판 1) → 기본 프리셋 구조 설계(입력 판 2) → 승인.
	// 신고서 · 광고 심사 기록은 넣지 않는다(시드는 그 단계를 흉내 내지 않는다).
	PresetApproved Preset = "approved"
	// PresetScored 는 BRF-27 을 채점(기본 프리셋 — 조건부추진 · 발행 적합) 상태로 둔다 — 채점 기록 하나(입력 판 1).
	// 쓰임: 녹화(프리셋 전환 — 기본 발행 적합 / 보수 발행하지 않음 → 구조 설계부터 앞으로 찍는다).
	PresetScored Preset = "scored"
	// PresetSubscription 은 BRF-27 을 청약 · 배정(모집 중) 상태로 둔다: approved 와 같은 기록 + 청약 열기 +
	// 시드 청약(투자자 A 65주). 배정 요청 전. 쓰임: 새 투자자 청약 → 배정 Maker/Checker → 발행 → 배정분 전송.
	PresetSubscription Preset = "subscription"
)

// Presets 는 고를 수 있는 시작 상태다.
var Presets = []Preset{PresetDefault, PresetScored, PresetApproved, PresetSubscription}

// Promo 는 시드 홍보 문구다(가상, 덱 04②). 분류는 시드가 정하지 않는다 — 광고 심사(T10)가 한다.
type Promo struct {
	Code   string
	Format string
	Text   string
}

// Promos 는 종목의 시드 홍보 문구다(BRF-27 만).
func Promos(eventID string) []Promo {
	if eventID != EventBRF27 {
		return nil
	}
	return []Promo{
		{"PRM-031", "라인업 숏폼", "삼락 강변 사흘, 글로벌 스테이지 라인업 공개"},    // 정답: 행사 홍보
		{"PRM-032", "배너 문구", "부락페 투자하면 연 18.5% 수익 확정"},        // 정답: 반려
		{"PRM-033", "청약 안내", "관객이 투자자가 되는 록페스티벌 — 1만 원부터 청약"}, // 정답: 투자 광고 · 준법 심사
	}
}

// FilingOriginal 은 발행사가 낸 신고서 원안의 기재 사항이다(가상, 덱 04① 정정 diff 의 "이전 판").
// STAR Agent 초안은 이것을 M1 저장 값(기본 판매율 · 원금 손실 시작)으로 정정한다.
type FilingOriginal struct {
	SalesAssumptionBp int64 // 원안의 기본 판매율 가정
	LossStartStated   bool  // 원금 손실 시작 판매율 문구
	ConflictDisclosed bool  // 이해상충 · 발행인 후순위 기재
}

// IssuerFilingOriginal 은 시드 종목의 발행사 원안이다(BRF-27 만: 업그레이드권 판매율 가정 95%, 손실 문구 ·
// 이해상충 3원칙 기재 없음).
func IssuerFilingOriginal(eventID string) (FilingOriginal, bool) {
	if eventID != EventBRF27 {
		return FilingOriginal{}, false
	}
	return FilingOriginal{SalesAssumptionBp: 9500, LossStartStated: false, ConflictDisclosed: false}, true
}

// 고정 ID.
const (
	UserOperator  = "b0000000-0000-4000-8000-000000000001"
	UserIssuer    = "b0000000-0000-4000-8000-000000000002"
	UserBroker    = "b0000000-0000-4000-8000-000000000003"
	UserTrustee   = "b0000000-0000-4000-8000-000000000004"
	UserInvestorA = "b0000000-0000-4000-8000-00000000000a"
	UserInvestorB = "b0000000-0000-4000-8000-00000000000b"
	UserInvestorX = "b0000000-0000-4000-8000-00000000000f"

	// EventBRF27 은 BRF-27 이다 — 예전 WAVE-27 의 ID 를 이어 쓴다(덱 v7, D-36).
	EventBRF27  = "e0000000-0000-4000-8000-000000000027"
	EventBIFF27 = "e0000000-0000-4000-8000-000000000b27"

	// EventWave27 은 예전 이름(= EventBRF27). 시드에는 더 이상 WAVE-27 이 없다.
	EventWave27 = EventBRF27
	// EventYeongdo 는 예전 영도 팝업 ID(시드에서 빠짐 — 규칙 시험의 입력만 남음).
	EventYeongdo = "e0000000-0000-4000-8000-0000000000d0"
)

// IsSeedUser 는 데모 계정(고정 ID)인가.
func IsSeedUser(id string) bool {
	for _, u := range Users() {
		if u.ID == id {
			return true
		}
	}
	return false
}

// SeedUserIDs 는 데모 계정 ID 들이다.
func SeedUserIDs() []string {
	out := []string{}
	for _, u := range Users() {
		out = append(out, u.ID)
	}
	return out
}

// Users 는 데모 계정이다(가상).
func Users() []User {
	return []User{
		{UserOperator, "operator", "플랫폼 운영자(BUSTAR)", domain.RoleOperator, domain.KYCNA, "", ""},
		{UserIssuer, "issuer", "발행인(SPC) · 삼락글로벌스테이지(가상)", domain.RoleIssuer, domain.KYCNA, "issuer", "Ff7UNND2HSiLfKN5nVit9wcxyyn5dHrqP7Gag4sjVEK9"},
		{UserBroker, "broker", "증권사 A (가상)", domain.RoleBroker, domain.KYCNA, "", ""},
		{UserTrustee, "trustee", "신탁사 A (가상)", domain.RoleTrustee, domain.KYCNA, "", ""},
		{UserInvestorA, "investor-a", "데모 투자자 A", domain.RoleInvestor, domain.KYCVerified, "investor-a", "6oMQ6S35NtNLfeYhTt6hXUY8dhwKGV6yB5wsuU8RsPKN"},
		{UserInvestorB, "investor-b", "데모 투자자 B", domain.RoleInvestor, domain.KYCVerified, "investor-b", "6LRDxK89bj9P1LDix41TxWsoZiVtpDgE24mFUDVHdz8g"},
		{UserInvestorX, "investor-x", "데모 투자자 X(비인가)", domain.RoleInvestor, domain.KYCNone, "investor-x", "ALRdkSv6wgCdpkhnfrhgZMV5mN5nK9Ssa75xwoZQuUr9"},
	}
}

func day(s string) time.Time {
	t, err := time.Parse(time.DateOnly, s)
	if err != nil {
		panic(err)
	}
	return t
}

// Wave27Input 은 시나리오 A 의 채점 · 시뮬 입력이다(concept.md §5.1, 덱 05A).
//
// 덱이 밝힌 값: 사업비 7.5억, 모집 4억(1만 원 × 4만 주), 후순위 2억, 협찬 선입금 1.5억,
// 티켓 1.6만 장 × 4.5만 원, 협찬 2.0억, F&B/MD 0.8억, 기본 판매율 85%, 이익 40%.
// 덱에 없는 채점 근거(계약 단계 · 개최 실적 등)는 덱 05A D-120 문장("출연 · 대관 계약,
// 전년 판매율, 협찬 LOI")에 맞춰 bustar-backend 가 정한 가상 값이다.
func Wave27Input() score.Input {
	return score.Input{
		ProjectCost:           750_000_000,
		TicketCapacity:        16_000,
		TicketPrice:           45_000,
		SponsorRevenue:        200_000_000,
		FnbMdRevenue:          80_000_000,
		BaseSellThroughBp:     8500,
		PrevYearSellThroughBp: 8500, // 정정 diff 근거 "전년 동급 행사 판매율"

		UnitPrice:                 10_000,
		Units:                     40_000,
		SubordinatedAmount:        200_000_000,
		SponsorPrepayAmount:       150_000_000,
		SponsorPrepayConfirmed:    false, // LOI 단계 — 확정은 보강 토글
		InvestorProfitShareBp:     4000,
		RainInsurance:             false, // 보강 토글
		MilestoneDrawdown:         true,
		ThirdPartyCustody:         true,
		PrincipalFirst:            true,
		SalesDataLinked:           true,
		TermMonths:                4, // 발행(D-60) → 청산(D+45)
		SettlementProcedure:       true,
		RefundOnUndersubscription: false,

		Venue:                score.VenueOutdoor,
		EventDays:            2,
		HeadlinerConfirmed:   false, // 07.14 수시공시로 확정(덱 04②)
		IssuerPriorEditions:  2,
		ArtistContractSigned: true,
		VenueContractSigned:  true,
		SponsorTier:          score.SponsorGeneral,
		BrokerStatus:         score.PartyNegotiating,
		TrusteeStatus:        score.PartyNegotiating,

		ConflictDisclosed:     false, // 신고서 누락 점검이 잡는 항목(덱 04①)
		PerksSeparated:        true,
		ReferralTicketOnly:    true,
		RiskDisclosureWritten: true,

		Recurring:          true,
		LocalTourismLinked: true,
	}
}

// YeongdoInput 은 시나리오 B 의 입력이다(concept.md §5.2: 5,000만 원 소액공모, 3주, 90일, 예비 점수 70).
// 사업비 · 입장권 · 수수료 매출 등은 덱에 없어 bustar-backend 가 정한 가상 값이다.
func YeongdoInput() score.Input {
	return score.Input{
		ProjectCost:           70_000_000,
		TicketCapacity:        12_000, // 3주 입장권
		TicketPrice:           7_000,
		SponsorRevenue:        0,
		FnbMdRevenue:          25_000_000, // 판매 매출 수수료
		BaseSellThroughBp:     7000,
		PrevYearSellThroughBp: 0, // 첫 소액공모

		UnitPrice:                 10_000,
		Units:                     5_000,
		SubordinatedAmount:        20_000_000,
		SponsorPrepayAmount:       0,
		SponsorPrepayConfirmed:    false,
		InvestorProfitShareBp:     4000,
		RainInsurance:             false,
		MilestoneDrawdown:         true,
		ThirdPartyCustody:         true,
		PrincipalFirst:            true,
		SalesDataLinked:           true, // POS 매출 주간 공시
		TermMonths:                3,    // 청약부터 정산까지 90일
		SettlementProcedure:       true,
		RefundOnUndersubscription: true, // 모집 미달 시 전액 반환

		Venue:                score.VenueIndoor,
		EventDays:            21,
		HeadlinerConfirmed:   true, // 입점 브랜드 확정
		IssuerPriorEditions:  0,
		ArtistContractSigned: true,
		VenueContractSigned:  true,
		SponsorTier:          score.SponsorNone,
		BrokerStatus:         score.PartyNegotiating,
		TrusteeStatus:        score.PartyNegotiating,

		ConflictDisclosed:     true,
		PerksSeparated:        true,
		ReferralTicketOnly:    true,
		RiskDisclosureWritten: true,

		Recurring:          true, // 다음 팝업 우선 청약권(시리즈)
		LocalTourismLinked: true,
	}
}

// EventsFor 는 시작 상태별 시드 종목이다(모르는 이름이면 false).
func EventsFor(p Preset) ([]Event, bool) {
	evs := Events()
	switch p {
	case "", PresetDefault:
		return evs, true
	case PresetScored:
		b := &evs[0]
		b.Status = domain.StatusScored
		b.Runs = []Run{{Kind: "base", InputVersion: 1, Input: BRF27Input()}}
		return evs, true
	case PresetApproved, PresetSubscription:
		base := BRF27Input()
		b := &evs[0]
		b.Status, b.Input, b.InputVersion, b.WithFilings = domain.StatusApproved, base, 2, true
		b.Runs = []Run{
			{Kind: "base", InputVersion: 1, Input: base},
			{Kind: "structured", InputVersion: 2, Input: base, Reinforcement: &score.Reinforcement{Preset: score.PresetBase}},
		}
		if p == PresetSubscription {
			b.Status, b.SeedSubscriptions = domain.StatusSubscription, Subscriptions(EventBRF27)
		}
		return evs, true
	}
	return nil, false
}

// Events 는 시드 종목이다(BRF-27 → BIFF-27 순 — 목록 맨 위가 BRF-27).
//
// 날짜 · 장소 · 소개문은 docs/research/brf/demo-data.md 의 [예시 · 가상] 값: BRF-27 2027-10-01(금)~10-03(일),
// 글로벌 스테이지 10-02~03, 정산 D+45 = 11-17, 청산 2027-12-01. BIFF-27 은 2027-10-07~16(예시).
func Events() []Event {
	return []Event{
		{
			ID: EventBRF27, Code: "BRF-27", Name: "부산국제록페스티벌 2027", Scene: "FESTIVAL",
			VenueName: "삼락생태공원", StartsOn: day("2027-10-01"), EndsOn: day("2027-10-03"),
			LiquidationOn: day("2027-12-01"),
			Summary:       "부산국제록페스티벌 2027 글로벌 스테이지(예시). 업그레이드권과 확장 존 매출로 관객 선순위 원금과 이익을 나눕니다. 원금 비보장 · 가상 데이터 · 주최 측과 협의된 상품 아님.",
			Status:        domain.StatusRegistered,
			Input:         BRF27Input(),
			Profile:       BRF27Profile(),
		},
		{
			ID: EventBIFF27, Code: "BIFF-27", Name: "부산국제영화제 2027", Scene: "STAGE",
			VenueName: "해운대해수욕장 야외 특설 스크린(가상)", StartsOn: day("2027-10-07"), EndsOn: day("2027-10-16"),
			LiquidationOn: day("2027-12-20"),
			Summary:       "부산국제영화제 기간에 해운대 해변 야외 스크린에서 상영을 넓히는 구성을 예시로 담았습니다. 오픈 예정 종목이며 금액과 구성은 예시입니다(가상 데이터 · 주최 측과 협의된 상품 아님).",
			Status:        domain.StatusRegistered,
			Input:         BIFF27Input(),
			Profile:       BIFF27Profile(),
		},
	}
}
