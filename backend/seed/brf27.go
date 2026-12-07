package seed

import (
	"github.com/karriz-dev/bustar/backend/internal/festival"
	"github.com/karriz-dev/bustar/backend/internal/score"
)

// BRF27Input 은 덱 v7 BRF-27(부산국제록페스티벌 2027 글로벌 스테이지 · 관객 선순위)의 입력이다.
//
// 숫자(사업비 · 업그레이드권 · 조달 · 워터폴)는 덱 11장 BASE 그대로(score.DeckBase). 덱에 없는 채점 근거(계약 단계 ·
// 운영 실적 · 전년 판매율 등)는 bustar-backend 가 정한 가상 값이다: D-120 청약 시점이라 헤드라이너 출연 계약은
// D-45 수시공시 예정(미확정), 증권사 · 신탁은 협의 중, 이해상충 3원칙 기재는 신고서 누락 점검이 잡는다.
func BRF27Input() score.Input {
	f := score.DeckBase()
	return score.Input{
		BaseSellThroughBp:     8500,
		PrevYearSellThroughBp: 8500, // 정정 diff 근거 "전년 유료 관객 실적"(가상 — 2026 유료 관객 약 8만, 주말권 조기 소진)

		UnitPrice:                 10_000,
		MilestoneDrawdown:         true,
		ThirdPartyCustody:         true,
		PrincipalFirst:            true,
		SalesDataLinked:           true,
		TermMonths:                6, // D-120 청약(2027-06-03) → 청산(2027-12-01)
		SettlementProcedure:       true,
		RefundOnUndersubscription: true,

		Venue:                score.VenueOutdoor,
		HeadlinerConfirmed:   false, // D-45 수시공시로 확정(덱 10장)
		IssuerPriorEditions:  3,     // 운영사(위탁 기획사, 가상)의 동급 축제 운영 실적
		ArtistContractSigned: true,  // 서브 · 무대 제작 계약
		VenueContractSigned:  true,  // 부산시 다년 개최 협약(비금전 보강)
		SponsorTier:          score.SponsorListedOrPublic,
		BrokerStatus:         score.PartyNegotiating,
		TrusteeStatus:        score.PartyNegotiating,

		ConflictDisclosed:     false, // 신고서 누락 점검이 잡는 항목(이해상충 3원칙 · 금융사 후순위)
		PerksSeparated:        true,
		ReferralTicketOnly:    true,
		RiskDisclosureWritten: true,

		Recurring:          true,
		LocalTourismLinked: true,

		Festival: &f,
	}.Normalized()
}

// BIFF27Input 은 BIFF-27(부산국제영화제 2027 해운대 야외 스크린 · 확장 상영, 오픈 예정)의 입력이다.
// 덱 10장은 "모집 6억 원 · 1주 1만 원 · 청산 2027.12" 만 밝힌다(금액은 예시) — 나머지는 bustar-backend 가 정한 가상 값.
func BIFF27Input() score.Input {
	f := score.Festival{
		HeadlinerFee: 150_000_000, HeadlinerCount: 2, SubHeadlinerFee: 50_000_000, SubHeadlinerCount: 2,
		UpgradePrice: 30_000, DailyCapacity: 8_000, Days: 5, SeniorAmount: 600_000_000,
		SeniorTargetBp: 1200, JuniorTargetBp: 2000, CityFundBp: 5000, RoyaltyBp: 300,
		FnbSpendPerHead: 10_000, FnbCommissionBp: 2500, MdSpendPerHead: 8_000, MdMarginBp: 3000,
		TravelRiderBp: 1500, InsuranceBp: 300, StageCost: 120_000_000, ZoneOpsCost: 50_000_000,
		MarketingCost: 60_000_000, IssuanceCost: 50_000_000, PlatformFeeBp: 400, OperatorShareBp: 1000,
		OperatorCap: 30_000_000,
	}
	return score.Input{
		BaseSellThroughBp: 8000, PrevYearSellThroughBp: 0,
		UnitPrice: 10_000, MilestoneDrawdown: true, ThirdPartyCustody: true, PrincipalFirst: true,
		SalesDataLinked: true, TermMonths: 6, SettlementProcedure: true, RefundOnUndersubscription: true,
		Venue: score.VenueOutdoor, HeadlinerConfirmed: false, IssuerPriorEditions: 1, ArtistContractSigned: false,
		VenueContractSigned: true, SponsorTier: score.SponsorGeneral, BrokerStatus: score.PartyNone,
		TrusteeStatus: score.PartyNone, ConflictDisclosed: false, PerksSeparated: true, ReferralTicketOnly: true,
		RiskDisclosureWritten: true, Recurring: true, LocalTourismLinked: true,
		Festival: &f,
	}.Normalized()
}

func brfBaseline() festival.Layer {
	return festival.Layer{
		Label: "Baseline · 예산", Summary: "모두의 축제로 지키는 층",
		What:     []string{"메인 스테이지 · 기존 무대", "무료 무대 · 시민 행사", "장소 · 안전 · 교통"},
		FundedBy: []string{"시비 · 국비 예산", "주류 · 식음료 · 통신 협찬", "기본 입장권 매출"},
		Note:     "투자가 부진해도 축제는 열립니다. 메인 스테이지 · 기존 무대와 무료 무대는 예산으로 지키며 증권과 무관합니다.",
	}
}

// 덱 10장 수시공시 · 06 · 13장 일정(축제 시작일 기준, 정산은 끝난 날 기준).
func festSchedule(passName string) []festival.ScheduleDef {
	return []festival.ScheduleDef{
		{Key: "subscription", DDay: "D-120", Offset: -120, Label: "증권신고서 효력 · 관객 선순위 청약", Kind: "offering"},
		{Key: "headliner", DDay: "D-45", Offset: -45, Label: "헤드라이너 2팀 출연 계약 · 공연 취소보험 가입", Kind: "disclosure"},
		{Key: "salesStart", DDay: "D-30", Offset: -30, Label: passName + " 판매 시작 · 일 1회 판매율 공시", Kind: "disclosure"},
		{Key: "festival", DDay: "D-DAY", Offset: 0, Label: "축제 · 업그레이드권 · 확장 존 매출 신탁 집계", Kind: "event"},
		{Key: "settlement", DDay: "D+45", Offset: 45, FromEnd: true, Label: "정산 · 워터폴 분배 · 토큰 소각", Kind: "settlement"},
	}
}

// BRF27Profile 은 BRF-27 의 설명 · 가상 주체 정보다(docs/research/brf/demo-data.md §0 · §3 · §5 · §8 · §9).
func BRF27Profile() *festival.Profile {
	return &festival.Profile{
		ShortName: "부락페", Area: "삼락", Subtitle: "글로벌 스테이지 · 관객 선순위",
		Example: festival.Example{IsExample: true, Notice: "예시 · 주최 측과 협의된 상품 아님", RealEventName: "부산국제록페스티벌"},
		Media: festival.Media{
			Card: "/media/events/brf-27/card.webp", Hero: "/media/events/brf-27/hero.webp",
			CardFallback: "/media/events/brf-27/card.jpg", HeroFallback: "/media/events/brf-27/hero.jpg",
			Alt: "강변 야외 무대와 관객을 그린 예시 이미지", Credit: "예시 이미지 · AI 생성", AIGenerated: true,
			Past: &festival.Image{Label: "지난 축제", Src: "/media/events/brf-27/photo-2016-crowd-card.webp",
				Fallback: "/media/events/brf-27/photo-2016-crowd-card.jpg", Alt: "삼락생태공원 록페스티벌 무대 앞 관객",
				Caption: "2016 부산국제록페스티벌 · 삼락생태공원",
				Credit:  "사진: 부산광역시 · Wikimedia Commons · CC BY-SA 4.0 (잘라 씀)"},
		},
		Baseline:      brfBaseline(),
		UpsideSummary: "세계적 무대를 키우는 층",
		UpsideWhat: []string{"글로벌 스테이지(가상) — 토 · 일 2일, 헤드라이너 2팀 · 서브 2팀(출연진 미정 · 가상)",
			"확장 존(가상) — 강변 로컬 키친 · 글로벌 스테이지 한정 MD · 쉼터", "해외 마케팅 · 공연 취소보험"},
		PassName:     "글로벌 스테이지 업그레이드권",
		PassIncludes: "기본 입장권 + 글로벌 스테이지(토 · 일) · 확장 존 입장",
		BaseTicketNote: "기본 입장권(약 12만 원 · 1일권)은 지금처럼 판매하는 Baseline 매출로 SPC 와 무관합니다. " +
			"기본 입장권만으로도 메인 스테이지와 기존 무대는 그대로 즐길 수 있습니다.",
		Schedule: festSchedule("업그레이드권"),
		Perks: festival.Perks{OutsideSecurity: true, Items: []string{"업그레이드권 선예매", "한정 굿즈"},
			Note: "증권 밖 별도 혜택입니다 — 수익과 무관합니다."},
		PublicSupport: festival.Support{Label: "부산시 비금전 보강", Items: []string{"장소 · 안전 · 교통 인프라", "다년 개최 협약", "시 채널 홍보 · 감독"},
			Note: "금전 보증 · 손실보전은 하지 않습니다(가정 시나리오 · 부산시와 협의된 것 아님)."},
		NextRound: festival.NextRound{Code: "BRF-28", Label: "BRF-28 우선 청약권", Eligibility: "보유자", DisplayOnly: true,
			Note: "표시만 — 실제 청약 기능이 아닙니다."},
		RecruitDemoBp: 6200,
		// 청약 기간 2주(2027-06-03 ~ 06-16, 가상) · 카드 "모집중 D-12"(덱 10장 · demo-data.md §0 — 데모 시계 06-04).
		SubscriptionDays:    14,
		RecruitDemoDaysLeft: 12,
		Parties:             brfParties(),
		Intro: "2000년 광안리에서 시작해 2011년부터 낙동강변 삼락생태공원에서 열리는, 국내에서 가장 오래 이어진 국제 록페스티벌입니다. " +
			"강변 잔디와 갈대숲 사이 무대에서 사흘 동안 국내외 밴드의 공연이 이어집니다. 2027년 예시 구성은 기존 무대에 글로벌 스테이지와 확장 존을 더했습니다.",
		CardLine:  "낙동강변 삼락생태공원 · 사흘간의 록페스티벌",
		Zone:      brfZone(),
		RiskCases: brfRiskCases(),
	}
}

// brfZone 은 확장 존 구성(가상, demo-data.md §4) — 주류는 Baseline 협찬이라 뺀다.
func brfZone() *festival.Zone {
	return &festival.Zone{Label: "확장 존(가상)", Parts: []festival.ZonePart{
		{Key: "fnb", Label: "강변 로컬 키친", Items: []string{"부산 로컬 먹거리(어묵 · 돼지국밥 · 밀면 · 씨앗호떡)", "로스터리 커피 · 베이커리", "무알코올 음료"},
			Rule: "입점수수료 = 매출의 25%"},
		{Key: "md", Label: "글로벌 스테이지 한정 MD", Items: []string{"한정 티셔츠", "페스티벌 타월", "우비(판초)", "반다나", "재사용 컵"},
			Rule: "MD 마진 30%"},
		{Key: "rest", Label: "쉼터", Items: []string{"그늘막", "휴대폰 충전", "물품 보관"}, Rule: ""},
	}, Note: "입점 10곳 안팎 · 업체 이름은 모두 가상. 주류 판매권은 Baseline 협찬으로 남아 SPC 에 들어오지 않습니다. 출자사 이해관계 업체는 MD · F&B 계약에서 뺍니다."}
}

// brfRiskCases 는 투자 위험 요인이다(demo-data.md §7 — 아티스트 이름 없이). 기상 취소는 실제 사례가 없어 일반 위험.
func brfRiskCases() []festival.RiskCase {
	return []festival.RiskCase{
		{Key: "headlinerCancel", Title: "헤드라이너 출연 취소", Kind: "fact", Source: "주최 측 공식 공지(2026-10-01)",
			Text: "2026년 개막 전날 1일차 해외 헤드라이너가 건강 사유로 불참을 알려 2일차 헤드라이너가 이틀 연속 무대에 섰습니다. 이 종목은 공연 취소보험(섭외비의 3%)과 동급 대체 출연 조항을 둡니다."},
		{Key: "pandemic", Title: "감염병 · 행정 취소", Kind: "fact", Source: "언론 보도(2020) · 부산시 보도자료(2021)",
			Text: "감염병 등으로 축제가 취소 · 축소된 해가 있습니다(2020 취소)."},
		{Key: "weather", Title: "야외 강변 기상", Kind: "general", Source: "",
			Text: "야외 강변 행사라 기상에 따라 운영이 바뀔 수 있습니다."},
		{Key: "capacity", Title: "수용 한계", Kind: "general", Source: "",
			Text: "업그레이드권은 하루 2만 5천 장 한정이라 수요가 있어도 판매 상한이 있습니다."},
		{Key: "publicBudget", Title: "공공 재원 변동", Kind: "general", Source: "",
			Text: "Baseline 예산은 해마다 심사를 거칩니다(SPC 와 별개)."},
	}
}

func brfParties() festival.Parties {
	return festival.Parties{
		IssuerName:     "삼락글로벌스테이지 유한회사 (가상)",
		IncorporatedOn: "2027-05-03",
		IssuerCapital:  10_000_000,
		IssuerItems: []festival.KV{
			{Label: "상호", Value: "삼락글로벌스테이지 유한회사 (가상)"},
			{Label: "법인등록번호", Value: "000000-0000000(가상)"},
			{Label: "사업자등록번호", Value: "000-00-00000(가상)"},
			{Label: "설립일", Value: "2027-05-03(가상)"},
			{Label: "소재지", Value: "부산광역시 (가상 주소)"},
			{Label: "대표이사", Value: "대표이사 (가상 인물)"},
			{Label: "자본금", Value: "1,000만 원(가상) — 금융사 후순위 출자에 포함"},
			{Label: "사업 목적", Value: "부산국제록페스티벌 2027 글로벌 스테이지 · 확장 존 공동사업(Upside 층) 단일 목적(가상)"},
			{Label: "존속 기간", Value: "설립일 ~ 2027-12 청산(1회차 정산 뒤 해산 · 토큰 소각)"},
			{Label: "결산일", Value: "2027-12-01(청산 결산, 가상)"},
			{Label: "출자자", Value: "금융사 A (가상) — 후순위 출자 · 관객 선순위는 투자계약증권"},
			{Label: "주체 제외", Value: "부산광역시 · 위탁 기획사는 SPC 주체가 아닙니다(이해상충 3원칙)"},
		},
		JuniorName:   "금융사 A (가상)",
		OperatorName: "기획사 A (가상)",
		OperatorItems: []festival.KV{
			{Label: "상호", Value: "기획사 A (가상)"},
			{Label: "사업자등록번호", Value: "000-00-00000(가상)"},
			{Label: "역할", Value: "글로벌 스테이지 · 확장 존 기획 · 섭외 · 운영(위탁)"},
			{Label: "계약 형태", Value: "정액 용역 + 성과보수(워터폴 잔여 10% · 상한 1억 원)"},
			{Label: "운영 실적", Value: "동급 야외 음악 축제 운영 3회(가상)"},
			{Label: "이해상충", Value: "SPC 주체 아님 · 자기 계약을 심사하지 않음 · 출자사 이해관계 업체는 MD · F&B 계약에서 배제"},
		},
		OperatorFinance: []festival.YearFinancials{
			{Year: 2024, Revenue: 5_200_000_000, OperatingIncome: 210_000_000, NetIncome: 160_000_000, Assets: 3_100_000_000, Liabilities: 1_800_000_000, Equity: 1_300_000_000},
			{Year: 2025, Revenue: 5_800_000_000, OperatingIncome: 260_000_000, NetIncome: 200_000_000, Assets: 3_400_000_000, Liabilities: 1_900_000_000, Equity: 1_500_000_000},
			{Year: 2026, Revenue: 6_600_000_000, OperatingIncome: 320_000_000, NetIncome: 250_000_000, Assets: 3_800_000_000, Liabilities: 2_050_000_000, Equity: 1_750_000_000},
		},
		TrustName: "신탁사 A (가상)",
		TrustItems: []festival.KV{
			{Label: "수탁자", Value: "신탁사 A (가상)"},
			{Label: "신탁 종류", Value: "자금 관리 신탁(가상) — 청약금 · 사업비 · 매출금 분리 보관"},
			{Label: "보관 대상", Value: "관객 선순위 청약금 · 금융사 후순위 출자금 · 업그레이드권 매출금 · 확장 존 수수료"},
			{Label: "인출 방식", Value: "마일스톤별 — 발행인 요청 → 신탁 · 금융사 A 확인(Maker/Checker)"},
			{Label: "매출 집계", Value: "예매처 A (모의 연동) · 확장 존 POS → 신탁 매출금 계좌, 일 1회 판매율 공시"},
			{Label: "보수", Value: "발행 · 신탁 · 공시 비용(사업비 내)에 포함"},
		},
		CityFundName: "부산 축제기금 (가상)",
		AuditItems: []festival.KV{
			{Label: "외부감사", Value: "해당 없음 — 설립 첫 회계연도 · 가상 SPC"},
			{Label: "정산보고서", Value: "D+45 정산보고서를 신탁사 A (가상) 확인 뒤 공시"},
			{Label: "운영사 재무", Value: "가상 값 · 감사 받지 않음"},
		},
		SubscriptionDate: "2027-06-03",
	}
}

// BIFF27Profile 은 BIFF-27(오픈 예정)의 설명이다(docs/research/brf/demo-data.md §10).
func BIFF27Profile() *festival.Profile {
	p := &festival.Profile{
		ShortName: "BIFF", Area: "해운대", Subtitle: "해운대 야외 스크린 · 확장 상영",
		Example: festival.Example{IsExample: true, Notice: "예시 · 주최 측과 협의된 상품 아님", RealEventName: "부산국제영화제"},
		Media: festival.Media{
			Card: "/media/events/biff-27/card.webp", Hero: "/media/events/biff-27/hero.webp",
			CardFallback: "/media/events/biff-27/card.jpg", HeroFallback: "/media/events/biff-27/hero.jpg",
			Alt: "해변 야외 스크린을 그린 예시 이미지", Credit: "예시 이미지 · AI 생성", AIGenerated: true,
		},
		Intro:       "부산국제영화제 기간에 해운대 해변 야외 스크린에서 상영을 넓히는 구성을 예시로 담았습니다. 오픈 예정 종목이며 금액과 구성은 예시입니다.",
		CardLine:    "해운대 해변 야외 스크린 · 확장 상영",
		RiskCases:   []festival.RiskCase{},
		OpeningSoon: true,
		Baseline: festival.Layer{
			Label: "Baseline · 예산", Summary: "영화제 본 상영을 지키는 층",
			What:     []string{"공식 상영 · 기존 상영관", "무료 야외 상영 · 시민 프로그램", "장소 · 안전 · 교통"},
			FundedBy: []string{"시비 · 국비 예산", "협찬", "기본 관람권 매출"},
			Note:     "투자가 부진해도 영화제는 열립니다. 본 상영은 증권과 무관합니다.",
		},
		UpsideSummary:  "해변 야외 상영을 넓히는 층",
		UpsideWhat:     []string{"해외 게스트 특별 상영 2회 · 서브 상영 2회", "해운대 야외 스크린 · 확장 존", "해외 마케팅 · 공연 취소보험"},
		PassName:       "야외 스크린 프리미엄석",
		PassIncludes:   "해운대 야외 스크린 지정석 · 확장 존 입장(예시)",
		BaseTicketNote: "기본 관람권은 Baseline 매출로 SPC 와 무관합니다.",
		Schedule:       festSchedule("프리미엄석"),
		Perks: festival.Perks{OutsideSecurity: true, Items: []string{"프리미엄석 선예매"},
			Note: "증권 밖 별도 혜택입니다 — 수익과 무관합니다."},
		PublicSupport: festival.Support{Label: "부산시 비금전 보강", Items: []string{"해변 사용 · 안전 · 교통", "시 채널 홍보 · 감독"},
			Note: "금전 보증 · 손실보전은 하지 않습니다(가정 시나리오)."},
		NextRound: festival.NextRound{Code: "BIFF-28", Label: "BIFF-28 우선 청약권", Eligibility: "보유자", DisplayOnly: true,
			Note: "표시만 — 실제 청약 기능이 아닙니다."},
		Parties: brfParties(),
	}
	p.Parties.IssuerName = "해운대야외상영 유한회사 (가상)"
	p.Parties.IssuerItems = append([]festival.KV{}, p.Parties.IssuerItems...)
	p.Parties.IssuerItems[0] = festival.KV{Label: "상호", Value: "해운대야외상영 유한회사 (가상)"}
	p.Parties.IssuerItems[7] = festival.KV{Label: "사업 목적", Value: "부산국제영화제 2027 해운대 야외 스크린 · 확장 상영 공동사업(Upside 층) 단일 목적(가상)"}
	p.Parties.IssuerItems[10] = festival.KV{Label: "출자자", Value: "금융사 B (가상) — 후순위 출자 · 관객 선순위는 투자계약증권"}
	p.Parties.JuniorName = "금융사 B (가상)"
	return p
}
