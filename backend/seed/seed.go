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
	Input         score.Input
	ScoreOnSeed   bool // 시드할 때 기본 채점 기록을 함께 남긴다(상태 scored)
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

// Users 는 데모 계정이다(가상).
func Users() []User {
	return []User{
		{UserOperator, "operator", "데모 운영자", domain.RoleOperator, domain.KYCNA, ""},
		{UserIssuer, "issuer", "데모 발행사(기획사)", domain.RoleIssuer, domain.KYCNA, "issuer"},
		{UserBroker, "broker", "데모 증권사", domain.RoleBroker, domain.KYCNA, ""},
		{UserTrustee, "trustee", "데모 신탁", domain.RoleTrustee, domain.KYCNA, ""},
		{UserInvestorA, "investor-a", "데모 투자자 A", domain.RoleInvestor, domain.KYCVerified, "investor-a"},
		{UserInvestorB, "investor-b", "데모 투자자 B", domain.RoleInvestor, domain.KYCVerified, "investor-b"},
		{UserInvestorX, "investor-x", "데모 투자자 X(비인가)", domain.RoleInvestor, domain.KYCNone, "investor-x"},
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
			ScoreOnSeed:   true,
		},
	}
}
