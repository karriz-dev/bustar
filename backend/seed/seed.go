// Package seed 는 데모 시드(가상 데이터)다: 데모 계정 7개, WAVE-27(시나리오 A), 영도 팝업(시나리오 B).
//
// 수치의 정본은 docs/concept.md §5 다. seed_test.go 가 같은지 확인한다.
// 데모 리셋(BUSTAR_DEMO=1)은 종목을 지우고 이 값으로 다시 넣는다. ID 는 고정이라 리셋 뒤에도 같다.
package seed

import (
	"time"

	"github.com/karriz-dev/bustar/backend/internal/domain"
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
	Input         score.Input // 지금 입력(InputVersion 판)
	InputVersion  int         // 0 이면 1
	Runs          []Run       // 시드할 때 함께 남기는 채점 기록(오래된 것부터)
	// SeedSubscriptions 는 Status 가 청약 · 배정일 때 함께 넣는 시드 청약이다(프리셋 subscription).
	SeedSubscriptions []SubscriptionSeed
}

// SubscriptionSeed 는 시드 청약 한 건이다(가상).
type SubscriptionSeed struct {
	UserID string
	Units  int64
}

// Subscriptions 는 시드 종목의 청약을 열 때 넣는 시드 청약이다(WAVE-27 만): 투자자 A 52주 — 1.3배 안분으로 40주 ·
// 40만 원(덱 04② "보유 40주 · 40만 원", 데모 반드시 경로 R4.10).
func Subscriptions(eventID string) []SubscriptionSeed {
	if eventID != EventWave27 {
		return nil
	}
	return []SubscriptionSeed{{UserID: UserInvestorA, Units: 52}}
}

// VirtualDemandBp 는 시드 종목의 목표 경쟁률이다(bp, 0 = 가상 청약 없음). WAVE-27 은 덱 04② "초과청약 1.3배" —
// 배정 요청 때 가상 청약(다른 채널 · 모의)이 청약 합계를 모집 주수 × 1.3 으로 맞춘다.
func VirtualDemandBp(eventID string) int64 {
	if eventID == EventWave27 {
		return 13000
	}
	return 0
}

// VirtualSubscribers 는 가상 청약자 수(표시용, 덱 04② "청약자 3,420명")다.
func VirtualSubscribers(eventID string) int {
	if eventID == EventWave27 {
		return 3420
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
	// PresetDefault 는 기본: WAVE-27 등록 · YEONGDO-27 채점(70).
	PresetDefault Preset = "default"
	// PresetApproved 는 WAVE-27 을 승인(⑤) 상태로 둔다: 기본 채점 72(입력 판 1) → 기본 보강(우천 보험 · 협찬 선입금 확정)
	// 구조 설계 78(입력 판 2) → 승인. 신고서 · 광고 심사 기록은 넣지 않는다(시드는 그 단계를 흉내 내지 않는다).
	// 쓰임: 투자자 앱 공개 종목의 승인 뒤 투자 정보(D-24) · 발행(S7) 이후 단계를 바로 리허설할 때.
	PresetApproved Preset = "approved"
	// PresetScored 는 WAVE-27 을 채점(72 · 조건부추진) 상태로 둔다 — 기본 채점 기록 하나(입력 판 1), 보강 전.
	// 쓰임: 녹화(영상이 S2 의 72 → 78 을 앞으로 찍는다).
	PresetScored Preset = "scored"
	// PresetSubscription 은 WAVE-27 을 청약 · 배정(청약 받는 중) 상태로 둔다: approved 와 같은 기록 + 청약 열기 +
	// 시드 청약(투자자 A 52주). 배정 요청 전. 쓰임: 새 투자자 청약 → 배정 Maker/Checker → 발행 → 배정분 전송.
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

// Promos 는 종목의 시드 홍보 문구다(WAVE-27 만).
func Promos(eventID string) []Promo {
	if eventID != EventWave27 {
		return nil
	}
	return []Promo{
		{"PRM-031", "라인업 숏폼", "광안리에서 여름 밤을"},    // 정답: 행사 홍보
		{"PRM-032", "배너 문구", "연 20% 수익 기대"},     // 정답: 반려
		{"PRM-033", "청약 안내", "관객이 주주가 되는 페스티벌"}, // 정답: 투자 광고 · 준법 심사
	}
}

// FilingOriginal 은 발행사가 낸 신고서 원안의 기재 사항이다(가상, 덱 04① 정정 diff 의 "이전 판").
// STAR Agent 초안은 이것을 M1 저장 값(기본 판매율 · 원금 손실 시작)으로 정정한다.
type FilingOriginal struct {
	SalesAssumptionBp int64 // 원안의 기본 판매율 가정
	LossStartStated   bool  // 원금 손실 시작 판매율 문구
	ConflictDisclosed bool  // 이해상충 · 발행인 후순위 기재
}

// IssuerFilingOriginal 은 시드 종목의 발행사 원안이다(WAVE-27 만: 판매율 가정 95%, 손실 문구 · 이해상충 기재 없음).
func IssuerFilingOriginal(eventID string) (FilingOriginal, bool) {
	if eventID != EventWave27 {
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

	EventWave27  = "e0000000-0000-4000-8000-000000000027"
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
		{UserOperator, "operator", "데모 운영자", domain.RoleOperator, domain.KYCNA, "", ""},
		{UserIssuer, "issuer", "데모 발행사(기획사)", domain.RoleIssuer, domain.KYCNA, "issuer", "Ff7UNND2HSiLfKN5nVit9wcxyyn5dHrqP7Gag4sjVEK9"},
		{UserBroker, "broker", "데모 증권사", domain.RoleBroker, domain.KYCNA, "", ""},
		{UserTrustee, "trustee", "데모 신탁", domain.RoleTrustee, domain.KYCNA, "", ""},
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
		w := &evs[0]
		w.Status = domain.StatusScored
		w.Runs = []Run{{Kind: "base", InputVersion: 1, Input: Wave27Input()}}
		return evs, true
	case PresetApproved, PresetSubscription:
		base := Wave27Input()
		r := score.DefaultReinforcement()
		structured := r.Apply(base)
		w := &evs[0]
		w.Status, w.Input, w.InputVersion = domain.StatusApproved, structured, 2
		w.Runs = []Run{
			{Kind: "base", InputVersion: 1, Input: base},
			{Kind: "structured", InputVersion: 2, Input: structured, Reinforcement: &r},
		}
		if p == PresetSubscription {
			w.Status, w.SeedSubscriptions = domain.StatusSubscription, Subscriptions(EventWave27)
		}
		return evs, true
	}
	return nil, false
}

// Events 는 시드 종목이다.
//
// 날짜는 덱에 "청산 2027.09"(A) · "D-45 청약 → D+45 정산, 90일"(B)만 있어 bustar-backend 가
// 정했다: A 는 2027-08-07(토)~08(일), 청산 D+45 = 2027-09-22. B 는 2027-05-01~21, 정산 2027-06-15.
func Events() []Event {
	return []Event{
		{
			ID: EventWave27, Code: "WAVE-27", Name: "광안리 썸머 웨이브 페스티벌 2027", Scene: "FESTIVAL",
			VenueName: "광안리 해변 특설무대", StartsOn: day("2027-08-07"), EndsOn: day("2027-08-08"),
			LiquidationOn: day("2027-09-22"),
			Summary:       "해변 음악 페스티벌 2일. 티켓 · 협찬 · F&B/MD 매출에서 비용을 뺀 이익을 투자자와 나눕니다(가상 데이터).",
			Status:        domain.StatusRegistered,
			Input:         Wave27Input(),
		},
		{
			ID: EventYeongdo, Code: "YEONGDO-27", Name: "영도 창고 로컬브랜드 팝업", Scene: "POP_UP",
			VenueName: "영도 창고", StartsOn: day("2027-05-01"), EndsOn: day("2027-05-21"),
			LiquidationOn: day("2027-06-15"),
			Summary:       "3주 팝업, 5,000만 원 소액공모. 모집 미달 시 전액 반환합니다(가상 데이터 · 오픈 예정).",
			Status:        domain.StatusScored,
			Input:         YeongdoInput(),
			Runs:          []Run{{Kind: "base", InputVersion: 1, Input: YeongdoInput()}},
		},
	}
}
