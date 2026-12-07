// Package festival 은 덱 v7(D-36) 축제 종목의 설명(Baseline / Upside · 트랜치 · 업그레이드권 · 일정 · 혜택)과
// 증권신고서 부록(가상 발행인 정보 · 재무제표, D-38)을 만든다.
//
// 순수 함수만 둔다(웹 · DB · LLM 을 모른다). 글과 고정 가상 정보는 Profile(시드 → events.profile), 숫자는 모두
// score 패키지의 모델에서 계산한다 — LLM 이 숫자를 정하지 않는다. 회사 이름은 모두 가상("금융사 A (가상)" 꼴),
// 식별번호는 실제처럼 보이지 않게 "000-00-00000(가상)" 꼴로 둔다.
package festival

import (
	"strings"
	"time"

	"github.com/karriz-dev/bustar/backend/internal/score"
)

// Example 은 실제 행사 이름을 빌린 예시 표시다.
type Example struct {
	IsExample     bool   `json:"isExample"`
	Notice        string `json:"notice"`
	RealEventName string `json:"realEventName"`
}

// Media 는 이미지 경로다(같은 출처 정적 파일). card · hero 는 WebP, *Fallback 은 같은 이름 JPG.
type Media struct {
	Card         string `json:"card"`
	Hero         string `json:"hero"`
	CardFallback string `json:"cardFallback"`
	HeroFallback string `json:"heroFallback"`
	Alt          string `json:"alt"`
	Credit       string `json:"credit"` // card · hero 의 화면 출처 문구
	AIGenerated  bool   `json:"aiGenerated"`
	Past         *Image `json:"past"` // 종목 페이지 보조 자리 "지난 축제" 사진(없으면 null)
}

// Image 는 출처 문구가 붙은 이미지 하나다.
type Image struct {
	Label       string `json:"label"` // 자리 이름(예: "지난 축제")
	Src         string `json:"src"`
	Fallback    string `json:"fallback"`
	Alt         string `json:"alt"`
	Caption     string `json:"caption"`
	Credit      string `json:"credit"`
	AIGenerated bool   `json:"aiGenerated"`
}

// Zone 은 확장 존 구성(가상)이다.
type Zone struct {
	Label string     `json:"label"`
	Parts []ZonePart `json:"parts"`
	Note  string     `json:"note"`
}

// ZonePart 는 확장 존의 한 구역이다.
type ZonePart struct {
	Key   string   `json:"key"` // fnb · md · rest
	Label string   `json:"label"`
	Items []string `json:"items"`
	Rule  string   `json:"rule"` // 수익 규칙(예: "입점수수료 = 매출의 25%") — 없으면 ""
}

// RiskCase 는 투자 위험 요인 하나다. Kind: fact(실제 있었던 일, 연도 · 출처) · general(일반 위험 — 실제 사례 아님).
type RiskCase struct {
	Key    string `json:"key"`
	Title  string `json:"title"`
	Text   string `json:"text"`
	Kind   string `json:"kind"`
	Source string `json:"source"`
}

// Layer 는 Baseline 또는 Upside 층의 설명이다.
type Layer struct {
	Label    string   `json:"label"`
	Summary  string   `json:"summary"`
	What     []string `json:"what"`
	FundedBy []string `json:"fundedBy"`
	Revenue  []string `json:"revenue,omitempty"`
	Note     string   `json:"note"`
}

// Perks 는 증권 밖 관객 혜택이다.
type Perks struct {
	OutsideSecurity bool     `json:"outsideSecurity"`
	Items           []string `json:"items"`
	Note            string   `json:"note"`
}

// Support 는 부산시 비금전 보강이다.
type Support struct {
	Label string   `json:"label"`
	Items []string `json:"items"`
	Note  string   `json:"note"`
}

// NextRound 는 다음 회차 우선 청약권(표시만)이다.
type NextRound struct {
	Code        string `json:"code"`
	Label       string `json:"label"`
	Eligibility string `json:"eligibility"`
	DisplayOnly bool   `json:"displayOnly"`
	Note        string `json:"note,omitempty"`
}

// ScheduleDef 는 일정 한 줄의 정의다(축제 시작일 · 끝난 날 기준 상대 일수).
type ScheduleDef struct {
	Key     string `json:"key"`
	DDay    string `json:"dday"`
	Offset  int    `json:"offset"`  // 기준일에서 며칠
	FromEnd bool   `json:"fromEnd"` // true 면 축제 끝난 날 기준(D+45)
	Label   string `json:"label"`
	Kind    string `json:"kind"` // offering · disclosure · event · settlement
}

// KV 는 표의 이름 · 값 한 줄이다.
type KV struct {
	Label string `json:"label"`
	Value string `json:"value"`
}

// YearFinancials 는 운영사 한 해 요약 재무(가상)다. 원.
type YearFinancials struct {
	Year            int   `json:"year"`
	Revenue         int64 `json:"revenue"`
	OperatingIncome int64 `json:"operatingIncome"`
	NetIncome       int64 `json:"netIncome"`
	Assets          int64 `json:"assets"`
	Liabilities     int64 `json:"liabilities"`
	Equity          int64 `json:"equity"`
}

// Parties 는 신고서 부록에 쓰는 가상 회사 정보다.
type Parties struct {
	IssuerName       string           `json:"issuerName"`       // SPC 상호(가상)
	IssuerItems      []KV             `json:"issuerItems"`      // 설립일 · 소재지 · 대표 … (가상)
	IssuerCapital    int64            `json:"issuerCapital"`    // 설립 자본금(원) — 금융사 후순위 출자에 포함
	IncorporatedOn   string           `json:"incorporatedOn"`   // 설립일(가상)
	JuniorName       string           `json:"juniorName"`       // 후순위 출자 금융사(가상)
	OperatorName     string           `json:"operatorName"`     // 위탁 기획사(가상)
	OperatorItems    []KV             `json:"operatorItems"`    // 운영사 개요(가상)
	OperatorFinance  []YearFinancials `json:"operatorFinance"`  // 최근 3년 요약 재무(가상)
	TrustName        string           `json:"trustName"`        // 신탁사(가상)
	TrustItems       []KV             `json:"trustItems"`       // 신탁 개요(가상)
	CityFundName     string           `json:"cityFundName"`     // 부산 축제기금(가상)
	AuditItems       []KV             `json:"auditItems"`       // 외부감사
	SubscriptionDate string           `json:"subscriptionDate"` // 재무상태표 기준일(청약 완료 예정)
}

// Profile 은 축제 종목의 고정 설명(시드 → events.profile)이다. 숫자는 여기 두지 않는다(입력에서 계산).
type Profile struct {
	ShortName      string        `json:"shortName"`
	Area           string        `json:"area"`
	Subtitle       string        `json:"subtitle"`
	Example        Example       `json:"example"`
	Media          Media         `json:"media"`
	OpeningSoon    bool          `json:"openingSoon"`
	Baseline       Layer         `json:"baseline"`
	UpsideWhat     []string      `json:"upsideWhat"`
	UpsideSummary  string        `json:"upsideSummary"`
	PassName       string        `json:"passName"`
	PassIncludes   string        `json:"passIncludes"`
	BaseTicketNote string        `json:"baseTicketNote"`
	Schedule       []ScheduleDef `json:"schedule"`
	Perks          Perks         `json:"perks"`
	PublicSupport  Support       `json:"publicSupport"`
	NextRound      NextRound     `json:"nextRound"`
	RecruitDemoBp  int64         `json:"recruitDemoBp"` // 청약 중 카드의 "모집률 가상"(고정 표시값)
	// SubscriptionDays 는 청약 기간(일, 시작일 포함 — 일정의 subscription 날부터)이다. 0 이면 마감일을 싣지 않는다.
	SubscriptionDays int `json:"subscriptionDays"`
	// RecruitDemoDaysLeft 는 청약 중 카드의 남은 날(데모 시계 기준 고정 표시값 — 덱 10장 "모집중 D-12")이다.
	RecruitDemoDaysLeft int        `json:"recruitDemoDaysLeft"`
	Parties             Parties    `json:"parties"`
	Intro               string     `json:"intro"`     // 종목 페이지 행사 소개(홍보 문구 — 투자 권유 · 수익 언급 없음)
	CardLine            string     `json:"cardLine"`  // 카드 한 줄
	Zone                *Zone      `json:"zone"`      // 확장 존 구성(가상)
	RiskCases           []RiskCase `json:"riskCases"` // 투자 위험 요인(실제 있었던 일 · 일반 위험)
}

// ── 응답 꼴(api.md §0.4) ─────────────────────────────────

// Tranche 는 순위 하나다.
type Tranche struct {
	Key              string      `json:"key"`
	Label            string      `json:"label"`
	Holder           string      `json:"holder"`
	Amount           *int64      `json:"amount"` // 승인 전 공개 응답에서 금융사 후순위는 null(D-24)
	Share            *score.Rate `json:"share"`  // 승인 전 공개 응답 null
	UnitPrice        *int64      `json:"unitPrice"`
	Units            *int64      `json:"units"`
	TargetReturn     *score.Rate `json:"targetReturn"` // 승인 전 공개 응답 null(수익률 — D-24)
	Rank             int         `json:"rank"`
	AbsorbsLossFirst bool        `json:"absorbsLossFirst"`
	OnChain          bool        `json:"onChain"`
	Record           string      `json:"record"`
	Note             string      `json:"note"`
}

// UpgradePass 는 업그레이드권이다.
type UpgradePass struct {
	Name           string `json:"name"`
	Price          int64  `json:"price"`
	VatIncluded    bool   `json:"vatIncluded"`
	Days           int64  `json:"days"`
	DailyCapacity  int64  `json:"dailyCapacity"`
	MaxTickets     int64  `json:"maxTickets"`
	Includes       string `json:"includes"`
	BaseTicketNote string `json:"baseTicketNote"`
}

// KeyLabel 은 key · label 한 쌍이다.
type KeyLabel struct {
	Key   string `json:"key"`
	Label string `json:"label"`
}

// Step 은 워터폴 한 칸의 설명이다.
type Step struct {
	No     int    `json:"no"`
	Key    string `json:"key"`
	Label  string `json:"label"`
	Detail string `json:"detail"`
}

// ScheduleItem 은 일정 한 줄(날짜 계산됨)이다.
type ScheduleItem struct {
	Key   string  `json:"key"`
	DDay  string  `json:"dday"`
	Date  *string `json:"date"`
	Label string  `json:"label"`
	Kind  string  `json:"kind"`
}

// Recruit 는 청약 중 카드의 모집률 · 남은 날(가상 고정 표시값 — 데모 시계 기준)이다.
type Recruit struct {
	Rate    score.Rate `json:"rate"`
	Virtual bool       `json:"virtual"`
	Label   string     `json:"label"`
	// 청약 기간 · 남은 날(api.md §0.4). 데모 시계(asOf)는 청약 기간 안의 가상 오늘이다 — 실제 달력이 아니다.
	OpensOn   *string `json:"opensOn"`   // 청약 시작(일정 D-120)
	ClosesOn  *string `json:"closesOn"`  // 청약 마감
	AsOf      *string `json:"asOf"`      // 데모 시계(가상 오늘) = closesOn − daysLeft
	DaysLeft  *int    `json:"daysLeft"`  // 마감까지 남은 날(0 = 마감일)
	DDay      string  `json:"dday"`      // "D-12" · 마감일 "D-DAY" · 모르면 ""
	Badge     string  `json:"badge"`     // 카드 머리 "모집중 D-12"(남은 날이 없으면 "모집중")
	ClockNote string  `json:"clockNote"` // "데모 시계 기준(가상)"
}

// View 는 Event.festival 응답이다.
type View struct {
	Model          string         `json:"model"`
	ShortName      string         `json:"shortName"`
	Area           string         `json:"area"`
	Subtitle       string         `json:"subtitle"`
	Example        Example        `json:"example"`
	Media          Media          `json:"media"`
	OpeningSoon    bool           `json:"openingSoon"`
	Baseline       Layer          `json:"baseline"`
	Upside         Layer          `json:"upside"`
	Capex          *int64         `json:"capex"` // 승인 전 공개 응답 null
	Tranches       []Tranche      `json:"tranches"`
	UpgradePass    UpgradePass    `json:"upgradePass"`
	RevenueSources []KeyLabel     `json:"revenueSources"`
	Deductions     []string       `json:"deductions"`
	Waterfall      []Step         `json:"waterfall"`
	Schedule       []ScheduleItem `json:"schedule"`
	Perks          Perks          `json:"perks"`
	PublicSupport  Support        `json:"publicSupport"`
	NextRound      NextRound      `json:"nextRound"`
	Recruit        *Recruit       `json:"recruit"`
	// InvestmentInfo 는 투자 숫자(사업비 · 금융사 후순위 · 목표수익 · 워터폴 금액)를 실었는가(D-24). 승인 전 공개
	// 응답은 disclosed:false 이고 그 칸들이 null · "증권신고서와 함께 공시".
	InvestmentInfo Disclosed  `json:"investmentInfo"`
	Phase          CodeLabel  `json:"phase"` // 투자자 카드의 단계 이름(오픈 예정 · 준비 중 · 청약 예정 · 모집 중 · 운영 중 · 정산 · 종료)
	Intro          string     `json:"intro"`
	CardLine       string     `json:"cardLine"`
	Zone           *Zone      `json:"zone"`
	RiskCases      []RiskCase `json:"riskCases"`
}

// Disclosed 는 투자 숫자 공시 여부다.
type Disclosed struct {
	Disclosed bool   `json:"disclosed"`
	Notice    string `json:"notice"`
}

// NoticeBeforeApproval 은 승인 전 투자 숫자 자리의 글이다(공개 metrics 와 같은 글).
const NoticeBeforeApproval = "증권신고서와 함께 공시"

// Redact 는 승인 전 공개 응답용으로 투자 숫자를 지운다(D-24 — 사업비 · 금융사 후순위 · 비중 · 목표수익 · 워터폴 금액).
// 관객 선순위 모집액 · 1주 가격 · 주수(= offering)와 업그레이드권 가격 · 수용 인원(상품 정보)은 남긴다.
func (v *View) Redact() {
	if v == nil {
		return
	}
	v.InvestmentInfo = Disclosed{Disclosed: false, Notice: NoticeBeforeApproval}
	v.Capex = nil
	for i := range v.Tranches {
		t := &v.Tranches[i]
		t.Share, t.TargetReturn = nil, nil
		if t.Key != "senior" {
			t.Amount = nil
		}
	}
	for i, f := range v.Upside.FundedBy {
		if strings.HasPrefix(f, "금융사 후순위") {
			v.Upside.FundedBy[i] = "금융사 후순위(" + NoticeBeforeApproval + ")"
		}
	}
	for i := range v.Waterfall {
		if v.Waterfall[i].Key != "seniorPrincipal" && v.Waterfall[i].Key != "excessSplit" {
			v.Waterfall[i].Detail = NoticeBeforeApproval
		}
	}
}

// CodeLabel 은 {code, label} 꼴이다(api.md 의 labeled 와 같다).
type CodeLabel struct {
	Code  string `json:"code"`
	Label string `json:"label"`
}

// 단계(phase) 코드.
var (
	PhaseOpeningSoon     = CodeLabel{"opening_soon", "오픈 예정"}
	PhasePreparing       = CodeLabel{"preparing", "준비 중"}
	PhaseSubscriptionDue = CodeLabel{"subscription_soon", "청약 예정"}
	PhaseRecruiting      = CodeLabel{"recruiting", "모집 중"}
	PhaseOperating       = CodeLabel{"operating", "운영 중"}
	PhaseSettled         = CodeLabel{"settled", "정산"}
	PhaseClosed          = CodeLabel{"closed", "종료"}
)

// PhaseOf 는 종목 상태(domain.Status 문자열)의 단계 이름이다. 오픈 예정 종목은 승인 전이면 늘 "오픈 예정".
func PhaseOf(p *Profile, status string) CodeLabel {
	switch status {
	case "approved":
		return PhaseSubscriptionDue
	case "subscription":
		return PhaseRecruiting
	case "issued", "operating":
		return PhaseOperating
	case "settled", "distributed":
		return PhaseSettled
	case "closed":
		return PhaseClosed
	}
	if p != nil && p.OpeningSoon {
		return PhaseOpeningSoon
	}
	return PhasePreparing
}

// Dates 는 일정 계산에 쓰는 종목 날짜다.
type Dates struct {
	StartsOn *time.Time
	EndsOn   *time.Time
}

// ModelName 은 Event.festival.model 값이다.
const ModelName = "baseline_upside_v7"

// BuildView 는 프로필 + 입력으로 Event.festival 을 만든다. 축제 입력이 아니거나 프로필이 없으면 nil.
// status 는 종목 상태(domain.Status 문자열) — 청약 · 배정이면 recruit 를 싣는다.
func BuildView(p *Profile, in score.Input, d Dates, status string) *View {
	recruit := status == "subscription"
	if p == nil || in.Festival == nil {
		return nil
	}
	in = in.Normalized()
	f := in.Festival
	capex, senior, junior := f.Capex(), f.Senior(), f.Junior()
	up, units := in.UnitPrice, in.Units
	v := &View{
		Model: ModelName, ShortName: p.ShortName, Area: p.Area, Subtitle: p.Subtitle, Example: p.Example, Media: p.Media,
		OpeningSoon: p.OpeningSoon, Baseline: p.Baseline,
		Upside: Layer{
			Label: "Upside · 투자", Summary: p.UpsideSummary, What: p.UpsideWhat,
			FundedBy: []string{
				"관객 선순위 " + score.EokText(senior) + " 원 (" + score.ManwonText(up) + " × " + unitsText(units) + ")",
				"금융사 후순위 " + score.EokText(junior) + " 원",
			},
			Revenue: []string{
				p.PassName + " 매출 100%",
				"확장 존 F&B 입점수수료 " + score.RateFromBp(f.FnbCommissionBp).String() + " · MD 마진 " + score.RateFromBp(f.MdMarginBp).String(),
			},
			Note: "초과이익 " + score.RateFromBp(f.CityFundBp).String() + " 가 다음 해 Baseline(부산 축제기금)으로 내려옵니다.",
		},
		Capex: &capex,
		Tranches: []Tranche{
			{Key: "senior", Label: "관객 선순위", Holder: "관객(일반 투자자)", Amount: &senior, Share: ratePtr(share(senior, capex)),
				UnitPrice: &up, Units: &units, TargetReturn: ratePtr(score.RateFromBp(f.SeniorTargetBp)), Rank: 1,
				OnChain: true, Record: "토큰(Solana devnet) · 권리 정본은 전자등록 계좌부(모의)",
				Note: p.PassName + " 매출에서 가장 먼저 원금을 돌려받습니다. 원금은 보장되지 않습니다."},
			{Key: "junior", Label: "금융사 후순위", Holder: p.Parties.JuniorName, Amount: &junior, Share: ratePtr(share(junior, capex)),
				TargetReturn: ratePtr(score.RateFromBp(f.JuniorTargetBp)), Rank: 2, AbsorbsLossFirst: true,
				OnChain: false, Record: "계좌부 · 신탁 기록(모의)", Note: "손실을 먼저 흡수합니다. 보증이 아닙니다."},
		},
		UpgradePass: UpgradePass{Name: p.PassName, Price: f.UpgradePrice, VatIncluded: true, Days: f.Days,
			DailyCapacity: f.DailyCapacity, MaxTickets: f.MaxTickets(), Includes: p.PassIncludes, BaseTicketNote: p.BaseTicketNote},
		RevenueSources: []KeyLabel{
			{"upgrade", p.PassName + " 매출 100%"},
			{"fnb", "확장 존 F&B 입점수수료 " + score.RateFromBp(f.FnbCommissionBp).String()},
			{"md", "확장 존 MD 마진 " + score.RateFromBp(f.MdMarginBp).String()},
		},
		Deductions: []string{"부가세", "예매처 수수료 " + score.RateFromBp(f.PlatformFeeBp).String(),
			"부산시 브랜드 로열티 " + score.RateFromBp(f.RoyaltyBp).String() + "(총판매)"},
		Waterfall:      Steps(in),
		Schedule:       schedule(p.Schedule, d),
		Perks:          p.Perks,
		PublicSupport:  p.PublicSupport,
		NextRound:      p.NextRound,
		Phase:          PhaseOf(p, status),
		InvestmentInfo: Disclosed{Disclosed: true, Notice: ""},
		Intro:          p.Intro,
		CardLine:       p.CardLine,
		Zone:           p.Zone,
		RiskCases:      p.RiskCases,
	}
	if v.RiskCases == nil {
		v.RiskCases = []RiskCase{}
	}
	if recruit && p.RecruitDemoBp > 0 {
		v.Recruit = recruitOf(p, v.Schedule)
	}
	return v
}

// recruitOf 는 청약 중 카드 값이다 — 청약 시작일(일정 subscription) + 기간 → 마감일, 마감일 − 남은 날 → 데모 시계.
func recruitOf(p *Profile, sch []ScheduleItem) *Recruit {
	r := &Recruit{Rate: score.RateFromBp(p.RecruitDemoBp), Virtual: true, Label: "모집률 가상", Badge: "모집중",
		ClockNote: "데모 시계 기준(가상)"}
	var opens *time.Time
	for _, it := range sch {
		if it.Key == "subscription" && it.Date != nil {
			if t, err := time.Parse(time.DateOnly, *it.Date); err == nil {
				opens = &t
				r.OpensOn = it.Date
			}
		}
	}
	if opens == nil || p.SubscriptionDays <= 0 || p.RecruitDemoDaysLeft < 0 || p.RecruitDemoDaysLeft >= p.SubscriptionDays {
		return r
	}
	closes := opens.AddDate(0, 0, p.SubscriptionDays-1)
	asOf := closes.AddDate(0, 0, -p.RecruitDemoDaysLeft)
	cs, as, left := closes.Format(time.DateOnly), asOf.Format(time.DateOnly), p.RecruitDemoDaysLeft
	r.ClosesOn, r.AsOf, r.DaysLeft = &cs, &as, &left
	r.DDay = "D-" + itoa(int64(left))
	if left == 0 {
		r.DDay = "D-DAY"
	}
	r.Badge = "모집중 " + r.DDay
	return r
}

// Steps 는 워터폴 순서 설명이다(금액 글은 입력에서).
func Steps(in score.Input) []Step {
	in = in.Normalized()
	f := in.Festival
	if f == nil {
		return []Step{}
	}
	return []Step{
		{1, "seniorPrincipal", "관객 원금", score.EokText(f.Senior()) + " 원"},
		{2, "juniorPrincipal", "금융사 원금", score.EokText(f.Junior()) + " 원"},
		{3, "operatorBonus", "운영사 성과보수", "잔여 " + score.RateFromBp(f.OperatorShareBp).String() + " · 상한 " + score.EokText(f.OperatorCap) + " 원"},
		{4, "seniorTarget", "관객 목표수익", "원금의 " + score.RateFromBp(f.SeniorTargetBp).String() + "까지"},
		{5, "juniorTarget", "금융사 목표수익", "원금의 " + score.RateFromBp(f.JuniorTargetBp).String() + "까지"},
		{6, "cityFund", "초과이익 " + score.RateFromBp(f.CityFundBp).String() + " 부산 축제기금", "다음 해 Baseline"},
		{7, "excessSplit", "초과이익 나머지 관객 · 금융사 반분", ""},
	}
}

func ratePtr(r score.Rate) *score.Rate { return &r }

func share(part, whole int64) score.Rate {
	if whole <= 0 {
		return score.Rate{}
	}
	return score.NewRate(part, whole)
}

func unitsText(units int64) string {
	if units >= 10_000 && units%10_000 == 0 {
		return score.ManwonText(units)[:len(score.ManwonText(units))-len(" 원")] + " 주"
	}
	return commaInt(units) + "주"
}

func schedule(defs []ScheduleDef, d Dates) []ScheduleItem {
	out := make([]ScheduleItem, 0, len(defs))
	for _, s := range defs {
		it := ScheduleItem{Key: s.Key, DDay: s.DDay, Label: s.Label, Kind: s.Kind}
		base := d.StartsOn
		if s.FromEnd && d.EndsOn != nil {
			base = d.EndsOn
		}
		if base != nil {
			v := base.AddDate(0, 0, s.Offset).Format(time.DateOnly)
			it.Date = &v
		}
		out = append(out, it)
	}
	return out
}

func commaInt(v int64) string {
	neg := v < 0
	if neg {
		v = -v
	}
	s := []byte{}
	str := itoa(v)
	for i := range len(str) {
		if i > 0 && (len(str)-i)%3 == 0 {
			s = append(s, ',')
		}
		s = append(s, str[i])
	}
	if neg {
		return "-" + string(s)
	}
	return string(s)
}

func itoa(v int64) string {
	if v == 0 {
		return "0"
	}
	var b [20]byte
	i := len(b)
	for v > 0 {
		i--
		b[i] = byte('0' + v%10)
		v /= 10
	}
	return string(b[i:])
}
