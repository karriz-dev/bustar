package score

// VenueType 은 행사 장소의 날씨 노출이다.
type VenueType string

// 장소 구분.
const (
	VenueIndoor  VenueType = "indoor"  // 실내
	VenueOutdoor VenueType = "outdoor" // 야외(해변 · 공원)
)

// PartyStatus 는 증권사 · 신탁 등 기관과의 계약 단계다.
type PartyStatus string

// 계약 단계.
const (
	PartyConfirmed   PartyStatus = "confirmed"   // 확정
	PartyNegotiating PartyStatus = "negotiating" // 협의 중
	PartyNone        PartyStatus = "none"        // 없음
)

// SponsorTier 는 협찬사의 신용 구분이다.
type SponsorTier string

// 협찬사 구분.
const (
	SponsorListedOrPublic SponsorTier = "listed_or_public" // 상장사 · 공공기관
	SponsorGeneral        SponsorTier = "general"          // 일반 기업
	SponsorNone           SponsorTier = "none"             // 없음
)

// Input 은 행사 등록(S1) 때 받는 채점 · 시뮬레이션 입력이다. 돈은 원, 비율은 bp.
//
// 매출 모형(덱 05A 의 가정): 티켓 매출만 판매율에 비례하고 협찬 · F&B/MD 매출과
// 사업비는 판매율과 무관하게 고정이다.
type Input struct {
	// 사업 · 매출
	ProjectCost           int64 `json:"projectCost"`           // 사업비(원)
	TicketCapacity        int64 `json:"ticketCapacity"`        // 판매 가능 티켓(장)
	TicketPrice           int64 `json:"ticketPrice"`           // 티켓 평균 단가(원)
	SponsorRevenue        int64 `json:"sponsorRevenue"`        // 협찬 매출 총액(원, 선입금 포함)
	FnbMdRevenue          int64 `json:"fnbMdRevenue"`          // F&B · MD 매출(원)
	BaseSellThroughBp     int64 `json:"baseSellThroughBp"`     // 기본 판매율 가정(bp)
	PrevYearSellThroughBp int64 `json:"prevYearSellThroughBp"` // 전년 동급 행사 판매율(bp, 0 = 실적 없음)

	// 조달 · 구조
	UnitPrice                 int64 `json:"unitPrice"`                 // 1주 가격(원)
	Units                     int64 `json:"units"`                     // 모집 주수
	SubordinatedAmount        int64 `json:"subordinatedAmount"`        // 발행인 후순위 자기투자(원)
	SponsorPrepayAmount       int64 `json:"sponsorPrepayAmount"`       // 협찬 선입금(원)
	SponsorPrepayConfirmed    bool  `json:"sponsorPrepayConfirmed"`    // 협찬 선입금 확정(false = LOI 단계)
	InvestorProfitShareBp     int64 `json:"investorProfitShareBp"`     // 이익 중 투자자 몫(bp)
	RainInsurance             bool  `json:"rainInsurance"`             // 우천 · 취소 보험 가입
	MilestoneDrawdown         bool  `json:"milestoneDrawdown"`         // 신탁 보관 + 마일스톤별 사업비 인출
	ThirdPartyCustody         bool  `json:"thirdPartyCustody"`         // 청약금 · 매출금 제3자(신탁) 보관
	PrincipalFirst            bool  `json:"principalFirst"`            // 투자자 원금 우선 회수 순서 명시
	SalesDataLinked           bool  `json:"salesDataLinked"`           // 예매처 · PG 매출 연동 공시
	TermMonths                int64 `json:"termMonths"`                // 발행부터 청산까지(개월)
	SettlementProcedure       bool  `json:"settlementProcedure"`       // 정산 · 분배 · 소각 절차 명시
	RefundOnUndersubscription bool  `json:"refundOnUndersubscription"` // 모집 미달 시 전액 반환 규정

	// 위험 · 거래상대방
	Venue                VenueType   `json:"venue"`                // 장소 구분
	EventDays            int64       `json:"eventDays"`            // 행사 일수
	HeadlinerConfirmed   bool        `json:"headlinerConfirmed"`   // 핵심 콘텐츠(헤드라이너 · 입점 브랜드) 확정
	IssuerPriorEditions  int64       `json:"issuerPriorEditions"`  // 발행인의 동급 행사 개최 실적(회)
	ArtistContractSigned bool        `json:"artistContractSigned"` // 출연 · 입점 계약 체결
	VenueContractSigned  bool        `json:"venueContractSigned"`  // 대관(장소) 계약 체결
	SponsorTier          SponsorTier `json:"sponsorTier"`          // 협찬사 구분
	BrokerStatus         PartyStatus `json:"brokerStatus"`         // 증권사(계좌관리기관)
	TrusteeStatus        PartyStatus `json:"trusteeStatus"`        // 신탁(청약금 보관)

	// 규제 · 공시
	ConflictDisclosed     bool `json:"conflictDisclosed"`     // 이해상충 · 발행인 후순위 투자 기재
	PerksSeparated        bool `json:"perksSeparated"`        // 투자자 혜택(Perk)을 증권과 분리
	ReferralTicketOnly    bool `json:"referralTicketOnly"`    // 공유 보상은 예매 · 방문에만
	RiskDisclosureWritten bool `json:"riskDisclosureWritten"` // 원금 비보장 · 손실 시작 판매율 위험 고지

	// 시장 · 확장
	Recurring          bool `json:"recurring"`          // 정례 개최(매년 반복)
	LocalTourismLinked bool `json:"localTourismLinked"` // 부산 관광 · 지역 연계

	// Festival 은 덱 v7(D-36) 의 Baseline / Upside 워터폴 가정값이다(축제 종목만, 예전 종목은 nil).
	// 있으면 사업비 · 티켓 · 주수 · 후순위 같은 예전 칸은 Normalized 가 이 값에서 다시 채운다.
	Festival *Festival `json:"festival,omitempty"`
}

// Offering 은 투자자 모집액(1주 가격 × 주수)이다.
func (in Input) Offering() int64 { return in.UnitPrice * in.Units }

// FixedRevenue 는 판매율과 무관한 매출(협찬 + F&B · MD)이다.
func (in Input) FixedRevenue() int64 { return in.SponsorRevenue + in.FnbMdRevenue }

// FundingTotal 은 조달 합계(투자자 모집 + 후순위 + 협찬 선입금)다.
func (in Input) FundingTotal() int64 {
	return in.Offering() + in.SubordinatedAmount + in.SponsorPrepayAmount
}

// FieldError 는 입력 한 칸의 잘못이다. Message 는 화면에 그대로 보일 한국어 문장이다.
type FieldError struct {
	Field   string `json:"field"`
	Message string `json:"message"`
}

// 넘침 방지 상한. 이 안에서는 int64 곱셈이 넘치지 않는다(score 패키지 주석 참고).
const (
	maxMoney    int64 = 1_000_000_000_000 // 1조 원
	maxCapacity int64 = 10_000_000        // 1천만 장
	maxPrice    int64 = 10_000_000        // 1천만 원
	maxUnits    int64 = 100_000_000
)

// Validate 는 입력을 검사해 잘못된 칸 목록을 돌려준다(없으면 nil).
func (in Input) Validate() []FieldError {
	var errs []FieldError
	if in.Festival != nil {
		if fe := in.validateFestival(); len(fe) > 0 {
			return fe
		}
		in = in.Normalized()
	}
	add := func(field, msg string) { errs = append(errs, FieldError{Field: field, Message: msg}) }
	money := func(field, name string, v int64, positive bool) {
		switch {
		case positive && v <= 0:
			add(field, topic(name)+" 0보다 큰 금액으로 적어 주세요.")
		case v < 0:
			add(field, topic(name)+" 0 이상으로 적어 주세요.")
		case v > maxMoney:
			add(field, topic(name)+" 1조 원 이하로 적어 주세요.")
		}
	}
	bp := func(field, name string, v int64) {
		if v < 0 || v > BpOne {
			add(field, topic(name)+" 0%에서 100% 사이로 적어 주세요.")
		}
	}

	money("projectCost", "사업비", in.ProjectCost, true)
	if in.TicketCapacity < 0 || in.TicketCapacity > maxCapacity {
		add("ticketCapacity", "판매 가능 티켓은 0장에서 1천만 장 사이로 적어 주세요.")
	}
	if in.TicketPrice < 0 || in.TicketPrice > maxPrice {
		add("ticketPrice", "티켓 단가는 0원에서 1천만 원 사이로 적어 주세요.")
	}
	money("sponsorRevenue", "협찬 매출", in.SponsorRevenue, false)
	money("fnbMdRevenue", "F&B · MD 매출", in.FnbMdRevenue, false)
	bp("baseSellThroughBp", "기본 판매율", in.BaseSellThroughBp)
	bp("prevYearSellThroughBp", "전년 판매율", in.PrevYearSellThroughBp)

	if in.UnitPrice <= 0 || in.UnitPrice > maxPrice {
		add("unitPrice", "1주 가격은 1원에서 1천만 원 사이로 적어 주세요.")
	}
	if in.Units <= 0 || in.Units > maxUnits {
		add("units", "모집 주수는 1주에서 1억 주 사이로 적어 주세요.")
	}
	if in.UnitPrice > 0 && in.Units > 0 && in.UnitPrice <= maxPrice && in.Units <= maxUnits && in.Offering() > maxMoney {
		add("units", "모집액(1주 가격 × 주수)은 1조 원 이하로 적어 주세요.")
	}
	money("subordinatedAmount", "후순위 자기투자", in.SubordinatedAmount, false)
	money("sponsorPrepayAmount", "협찬 선입금", in.SponsorPrepayAmount, false)
	if in.SponsorPrepayAmount > in.SponsorRevenue && in.SponsorPrepayAmount >= 0 && in.SponsorRevenue >= 0 {
		add("sponsorPrepayAmount", "협찬 선입금은 협찬 매출 총액보다 클 수 없어요. 협찬 매출에 선입금이 포함됩니다.")
	}
	bp("investorProfitShareBp", "투자자 이익 배분율", in.InvestorProfitShareBp)
	if in.TermMonths < 1 || in.TermMonths > 120 {
		add("termMonths", "청산까지 기간은 1개월에서 120개월 사이로 적어 주세요.")
	}

	if in.Venue != VenueIndoor && in.Venue != VenueOutdoor {
		add("venue", "장소 구분은 indoor(실내) 또는 outdoor(야외)로 적어 주세요.")
	}
	if in.EventDays < 1 || in.EventDays > 366 {
		add("eventDays", "행사 일수는 1일에서 366일 사이로 적어 주세요.")
	}
	if in.IssuerPriorEditions < 0 || in.IssuerPriorEditions > 1000 {
		add("issuerPriorEditions", "개최 실적은 0회 이상으로 적어 주세요.")
	}
	switch in.SponsorTier {
	case SponsorListedOrPublic, SponsorGeneral, SponsorNone:
	default:
		add("sponsorTier", "협찬사 구분은 listed_or_public · general · none 중 하나로 적어 주세요.")
	}
	for _, p := range []struct {
		field, name string
		v           PartyStatus
	}{{"brokerStatus", "증권사 계약 단계", in.BrokerStatus}, {"trusteeStatus", "신탁 계약 단계", in.TrusteeStatus}} {
		switch p.v {
		case PartyConfirmed, PartyNegotiating, PartyNone:
		default:
			add(p.field, topic(p.name)+" confirmed · negotiating · none 중 하나로 적어 주세요.")
		}
	}
	return errs
}

// topic 은 이름 뒤에 받침에 맞는 보조사(은/는)를 붙인다. 이름이 한글로 끝나지 않으면 "는".
func topic(name string) string {
	r := []rune(name)
	if len(r) == 0 {
		return name
	}
	last := r[len(r)-1]
	if last >= 0xAC00 && last <= 0xD7A3 && (last-0xAC00)%28 != 0 {
		return name + "은"
	}
	return name + "는"
}
