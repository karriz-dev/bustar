package score

// 축제(v7) 종목의 시뮬 응답 조각 — 행 · 시뮬 머리 · 프리셋 요약.

// 덱 11 · 12장 판매율 민감도 표의 판매율.
var festivalSensitivityPoints = []int64{10000, 9000, 8500, 7000, 6000, 5000, 4000, 3000}

// festivalRow 는 판매율 s 의 행(예전 칸은 §0.7 의 뜻으로 채움). in 은 Normalized.
func festivalRow(in Input, s int64) Row {
	fr := in.Festival.FestivalAt(s, in.UnitPrice)
	return Row{
		SellThrough:          RateFromBp(s),
		TicketsSold:          fr.UpgradeSold,
		TicketRevenue:        fr.GrossSales,
		SponsorRevenue:       0,
		FnbMdRevenue:         fr.ZoneIncome(),
		TotalRevenue:         fr.RecoveryPool,
		ProjectCost:          fr.Capex,
		OperatingProfit:      fr.BusinessProfit,
		SubordinatedAbsorbed: fr.Junior.Principal - fr.Waterfall.JuniorPrincipal,
		InvestorProfit:       fr.Senior.Profit,
		InvestorPayout:       fr.Senior.Payout,
		InvestorReturn:       fr.Senior.Return,
		Zone:                 fr.Zone,
		Markers:              []string{},
		Festival:             &fr,
	}
}

// Labeled 는 코드 · 이름 한 쌍이다.
type Labeled struct {
	Code  string `json:"code"`
	Label string `json:"label"`
}

// FestTerms 는 워터폴 조건이다.
type FestTerms struct {
	SeniorTarget  Rate  `json:"seniorTarget"`
	JuniorTarget  Rate  `json:"juniorTarget"`
	CityFund      Rate  `json:"cityFund"`
	Royalty       Rate  `json:"royalty"`
	PlatformFee   Rate  `json:"platformFee"`
	OperatorShare Rate  `json:"operatorShare"`
	OperatorCap   int64 `json:"operatorCap"`
}

// PresetSummary 는 프리셋 전환 단추에 바로 쓸 요약이다(점수 없음).
type PresetSummary struct {
	Code      string    `json:"code"`
	Label     string    `json:"label"`
	BreakEven Threshold `json:"breakEven"`
	LossStart Threshold `json:"lossStart"`
	Gate      Gate      `json:"gate"`
	Capex     int64     `json:"capex"`
}

// FestSim 은 시뮬 응답의 축제 머리다.
type FestSim struct {
	Model          string          `json:"model"`
	Preset         Labeled         `json:"preset"`
	Costs          []CostLine      `json:"costs"`
	Capex          int64           `json:"capex"`
	Senior         int64           `json:"senior"`
	Junior         int64           `json:"junior"`
	SeniorUnits    int64           `json:"seniorUnits"`
	UnitPrice      int64           `json:"unitPrice"`
	UpgradePrice   int64           `json:"upgradePrice"`
	MaxTickets     int64           `json:"maxTickets"`
	Terms          FestTerms       `json:"terms"`
	Gate           Gate            `json:"gate"`
	Presets        []PresetSummary `json:"presets"`
	WaterfallOrder string          `json:"waterfallOrder"`
	Notes          []string        `json:"notes"`
}

// WaterfallOrder 는 배분 순서 한 줄이다(덱 11장).
const WaterfallOrder = "관객 원금 → 금융사 원금 → 운영사 성과보수 → 관객 목표수익 → 금융사 목표수익 → 초과이익(부산 기금 / 나머지는 관객 · 금융사 반분)"

func festivalAssumptions() []string {
	return []string{
		"판매율은 글로벌 스테이지 업그레이드권 판매율입니다(최대 매수 = 일 수용 × 운영 일수).",
		"회수재원 = 업그레이드권 순매출(부가세 제외) − 예매처 수수료 − 부산시 로열티(총판매) + 확장 존 F&B 입점수수료 · MD 마진.",
		WaterfallOrder + ".",
		"손실은 금융사 후순위가 먼저 흡수하고(보증 아님), 후순위가 모두 쓰인 뒤 관객 원금 손실이 시작됩니다.",
		"금액은 원 단위로 내림합니다. 수익률은 반올림 전 금액으로 계산합니다(D-18) · 1회차 정산 기준(연환산 아님).",
		"가상 데이터 · 원금 비보장 · 설명용 가정(개런티는 비공개 추정치).",
	}
}

func festSim(in Input, be, ls Threshold) FestSim {
	f := in.Festival
	return FestSim{
		Model: ModelFestival, Preset: Labeled{PresetBase, "기본"},
		Costs: f.Costs(), Capex: f.Capex(), Senior: f.Senior(), Junior: f.Junior(),
		SeniorUnits: in.Units, UnitPrice: in.UnitPrice, UpgradePrice: f.UpgradePrice, MaxTickets: f.MaxTickets(),
		Terms: FestTerms{
			SeniorTarget: RateFromBp(f.SeniorTargetBp), JuniorTarget: RateFromBp(f.JuniorTargetBp),
			CityFund: RateFromBp(f.CityFundBp), Royalty: RateFromBp(f.RoyaltyBp), PlatformFee: RateFromBp(f.PlatformFeeBp),
			OperatorShare: RateFromBp(f.OperatorShareBp), OperatorCap: f.OperatorCap,
		},
		Gate:           GateFor(be),
		Presets:        PresetSummaries(in),
		WaterfallOrder: WaterfallOrder,
		Notes: []string{
			"장소 · 안전 · 교통 인프라는 부산시의 비금전적 보강으로 사업비에서 제외했습니다.",
			"모든 수치는 설명용 가정 · 개런티는 비공개 추정치 · 수익률은 1회차 정산 기준(연환산 아님)",
			"부산시 환원 = 로열티 3% + 초과이익 50% 기금 · Baseline 예산은 별도",
		},
	}
}

// PresetSummaries 는 기본 · 보수 · 낙관의 손익분기 · 손실 시작 · 게이트다(축제 입력이 아니면 빈 목록).
func PresetSummaries(in Input) []PresetSummary {
	out := []PresetSummary{}
	if in.Festival == nil {
		return out
	}
	for _, p := range PresetDefs {
		pin, _ := p.Apply(in)
		_, be := breakEven(pin)
		_, ls := lossStart(pin)
		out = append(out, PresetSummary{Code: p.Code, Label: p.Label, BreakEven: be, LossStart: ls, Gate: GateFor(be), Capex: pin.ProjectCost})
	}
	return out
}

// BreakEvenOf 는 입력의 손익분기다(공개 · 정산 화면용).
func BreakEvenOf(in Input) Threshold { _, t := breakEven(in.Normalized()); return t }

// LossStartOf 는 입력의 (관객) 원금 손실 시작이다.
func LossStartOf(in Input) Threshold { _, t := lossStart(in.Normalized()); return t }
