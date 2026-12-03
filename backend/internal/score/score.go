package score

// Verdict 는 총점 구간 판정이다(덱 06 각주: 85+ 적극추진 / 70~84 조건부 / 50~69 구조보완 / 50- 보류).
type Verdict struct {
	Code       string `json:"code"`       // proceed · conditional · restructure · hold
	Label      string `json:"label"`      // 적극추진 · 조건부추진 · 구조보완 · 보류 (덱 04① · design.md ScoreDial)
	ShortLabel string `json:"shortLabel"` // 적극추진 · 조건부 · 구조보완 · 보류 (덱 06 각주)
	Guidance   string `json:"guidance"`   // 한 줄 안내
}

// VerdictFor 는 총점의 판정을 돌려준다.
func VerdictFor(total int) Verdict {
	switch {
	case total >= 85:
		return Verdict{"proceed", "적극추진", "적극추진", "구조 그대로 발행 준비로 넘어갈 수 있습니다."}
	case total >= 70:
		return Verdict{"conditional", "조건부추진", "조건부", "약한 지표를 보강하는 조건으로 추진합니다."}
	case total >= 50:
		return Verdict{"restructure", "구조보완", "구조보완", "70점 미만은 구조 보완부터 합니다."}
	default:
		return Verdict{"hold", "보류", "보류", "발행을 보류하고 사업 구조를 다시 짭니다."}
	}
}

// Bands 는 판정 경계(점수판 눈금용).
var Bands = []int{50, 70, 85}

// Indicator 는 지표 하나의 점수다.
type Indicator struct {
	Key   string     `json:"key"`
	Name  string     `json:"name"`
	Group string     `json:"group"`
	Score int        `json:"score"`
	Max   int        `json:"max"`
	Weak  bool       `json:"weak"` // 만점의 50% 미만(보강 필요)
	Items []RuleItem `json:"items"`
}

// Group 은 묶음 소계다.
type Group struct {
	Key        string      `json:"key"`
	Name       string      `json:"name"`
	Score      int         `json:"score"`
	Max        int         `json:"max"`
	Indicators []Indicator `json:"indicators"`
}

// KeyFigures 는 채점과 함께 보여 줄 손익 핵심값이다(시뮬레이션의 요약).
type KeyFigures struct {
	BaseSellThrough Rate      `json:"baseSellThrough"`
	BaseReturn      Rate      `json:"baseReturn"` // 기본 판매율의 투자자 수익률
	BreakEven       Threshold `json:"breakEven"`
	LossStart       Threshold `json:"lossStart"`
}

// Result 는 STAR Score 한 번의 채점 결과다.
type Result struct {
	RulesVersion string     `json:"rulesVersion"`
	Total        int        `json:"total"`
	Max          int        `json:"max"`
	Verdict      Verdict    `json:"verdict"`
	Bands        []int      `json:"bands"`
	Groups       []Group    `json:"groups"`
	KeyFigures   KeyFigures `json:"keyFigures"`
}

// Indicator 는 key 로 지표를 찾는다(없으면 false).
func (r Result) Indicator(key string) (Indicator, bool) {
	for _, g := range r.Groups {
		for _, ind := range g.Indicators {
			if ind.Key == key {
				return ind, true
			}
		}
	}
	return Indicator{}, false
}

// Score 는 입력을 채점한다. 입력은 Validate 를 통과했다고 본다.
func Score(in Input) Result {
	c := newCalc(in)
	res := Result{RulesVersion: RulesVersion, Max: 100, Bands: Bands}
	for _, gd := range groupDefs {
		g := Group{Key: gd.key, Name: gd.name, Max: gd.max}
		for _, d := range indicatorDefs {
			if d.group != gd.key {
				continue
			}
			items := d.eval(c)
			sum := 0
			for _, it := range items {
				sum += it.Points
			}
			sum = min(sum, d.max)
			g.Indicators = append(g.Indicators, Indicator{
				Key: d.key, Name: d.name, Group: d.group, Score: sum, Max: d.max,
				Weak: sum*2 < d.max, Items: items,
			})
			g.Score += sum
		}
		res.Groups = append(res.Groups, g)
		res.Total += g.Score
	}
	res.Verdict = VerdictFor(res.Total)

	_, be := breakEven(in)
	_, ls := lossStart(in)
	res.KeyFigures = KeyFigures{
		BaseSellThrough: RateFromBp(in.BaseSellThroughBp),
		BaseReturn:      RowAt(in, in.BaseSellThroughBp).InvestorReturn,
		BreakEven:       be,
		LossStart:       ls,
	}
	return res
}

// Reinforcement 는 보강 장치 토글이다. nil 인 칸은 입력값을 그대로 쓴다.
type Reinforcement struct {
	SubordinatedAmount     *int64 `json:"subordinatedAmount,omitempty"`     // 발행인 후순위 자기투자(원). 0 이면 없음
	RainInsurance          *bool  `json:"rainInsurance,omitempty"`          // 우천 · 취소 보험
	SponsorPrepayConfirmed *bool  `json:"sponsorPrepayConfirmed,omitempty"` // 협찬 선입금 확정
}

// Apply 는 입력에 보강 토글을 덮어쓴 새 입력을 돌려준다.
func (r Reinforcement) Apply(in Input) Input {
	out := in
	if r.SubordinatedAmount != nil {
		out.SubordinatedAmount = *r.SubordinatedAmount
	}
	if r.RainInsurance != nil {
		out.RainInsurance = *r.RainInsurance
	}
	if r.SponsorPrepayConfirmed != nil {
		out.SponsorPrepayConfirmed = *r.SponsorPrepayConfirmed
	}
	return out
}

// DefaultReinforcement 는 덱 04① 의 보강 시뮬레이션(우천 취소보험 가입 + 협찬 선입금 확정)이다.
func DefaultReinforcement() Reinforcement {
	t := true
	return Reinforcement{RainInsurance: &t, SponsorPrepayConfirmed: &t}
}

// IndicatorDelta 는 보강 전후 지표 점수 차이다.
type IndicatorDelta struct {
	Key    string `json:"key"`
	Name   string `json:"name"`
	Before int    `json:"before"`
	After  int    `json:"after"`
	Delta  int    `json:"delta"`
}

// Comparison 은 보강 재채점 결과다.
type Comparison struct {
	Applied    Reinforcement    `json:"applied"`
	Before     Result           `json:"before"`
	After      Result           `json:"after"`
	TotalDelta int              `json:"totalDelta"`
	Deltas     []IndicatorDelta `json:"deltas"` // 바뀐 지표만, 지표 순서대로
}

// Reinforce 는 입력을 보강 전(입력 그대로)과 보강 후(토글 적용)로 두 번 채점해 비교한다.
func Reinforce(in Input, r Reinforcement) Comparison {
	before := Score(in)
	after := Score(r.Apply(in))
	cmp := Comparison{Applied: r, Before: before, After: after, TotalDelta: after.Total - before.Total, Deltas: []IndicatorDelta{}}
	for _, d := range indicatorDefs {
		b, _ := before.Indicator(d.key)
		a, _ := after.Indicator(d.key)
		if a.Score != b.Score {
			cmp.Deltas = append(cmp.Deltas, IndicatorDelta{Key: d.key, Name: d.name, Before: b.Score, After: a.Score, Delta: a.Score - b.Score})
		}
	}
	return cmp
}

// CatalogIndicator 는 지표 정의다.
type CatalogIndicator struct {
	Key  string `json:"key"`
	Name string `json:"name"`
	Max  int    `json:"max"`
}

// CatalogGroup 은 묶음 정의다.
type CatalogGroup struct {
	Key        string             `json:"key"`
	Name       string             `json:"name"`
	Max        int                `json:"max"`
	Indicators []CatalogIndicator `json:"indicators"`
}

// VerdictBand 는 판정 구간이다(min ≤ 총점 ≤ max).
type VerdictBand struct {
	Min     int     `json:"min"`
	Max     int     `json:"max"`
	Verdict Verdict `json:"verdict"`
}

// CatalogInfo 는 채점 틀(묶음 · 지표 · 만점 · 판정 구간)이다.
type CatalogInfo struct {
	RulesVersion string         `json:"rulesVersion"`
	Max          int            `json:"max"`
	Bands        []int          `json:"bands"`
	Verdicts     []VerdictBand  `json:"verdicts"`
	Groups       []CatalogGroup `json:"groups"`
	Note         string         `json:"note"`
}

// Catalog 는 채점 틀을 돌려준다.
func Catalog() CatalogInfo {
	c := CatalogInfo{
		RulesVersion: RulesVersion, Max: 100, Bands: Bands,
		Verdicts: []VerdictBand{
			{85, 100, VerdictFor(85)}, {70, 84, VerdictFor(70)}, {50, 69, VerdictFor(50)}, {0, 49, VerdictFor(0)},
		},
		Note: "STAR Score Framework v1.0 의 10지표 · 100점. 지표별 채점 규칙은 기획1 원본(D-12) 대기 중이라 덱 04① 을 재현하는 임시 규칙입니다.",
	}
	for _, gd := range groupDefs {
		g := CatalogGroup{Key: gd.key, Name: gd.name, Max: gd.max}
		for _, d := range indicatorDefs {
			if d.group == gd.key {
				g.Indicators = append(g.Indicators, CatalogIndicator{Key: d.key, Name: d.name, Max: d.max})
			}
		}
		c.Groups = append(c.Groups, g)
	}
	return c
}
