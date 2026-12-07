package festival

import (
	"time"

	"github.com/karriz-dev/bustar/backend/internal/score"
)

// 증권신고서 부록 — 가상 발행인 정보 · 재무제표(D-38, api.md §0.12). 숫자는 모두 입력 → score 모델에서 계산한다.

// Column 은 표의 열이다. Type: text · won · rate · count · date.
type Column struct {
	Key   string `json:"key"`
	Label string `json:"label"`
	Type  string `json:"type"`
}

// Row 는 표의 줄이다. Cells 의 값은 string · int64 · score.Rate · nil. Type 이 있으면 그 줄의 숫자 칸은 그 꼴이다.
type Row struct {
	Key      string         `json:"key"`
	Cells    map[string]any `json:"cells"`
	Emphasis bool           `json:"emphasis"`
	Type     string         `json:"type,omitempty"`
}

// Table 은 부록 표 하나다(kind: keyValue · table).
type Table struct {
	Key     string   `json:"key"`
	No      string   `json:"no"`
	Title   string   `json:"title"`
	Kind    string   `json:"kind"`
	Unit    string   `json:"unit,omitempty"`
	Items   []KV     `json:"items,omitempty"`
	Columns []Column `json:"columns,omitempty"`
	Rows    []Row    `json:"rows,omitempty"`
	Notes   []string `json:"notes"`
}

// Annex 는 신고서 부록 전체다.
type Annex struct {
	Virtual bool    `json:"virtual"`
	Notice  string  `json:"notice"`
	AsOf    string  `json:"asOf"`
	Tables  []Table `json:"tables"`
}

// AnnexNotice 는 부록 머리 고지다.
const AnnexNotice = "가상 발행인 · 가상 재무 정보 — 실존 회사가 아닙니다 · 금액은 STAR Score 모델 계산값(설명용 가정)"

// BuildAnnex 는 프로필 + 근거 입력(구조 설계 확정 판)으로 부록을 만든다. 축제 종목이 아니면 nil.
func BuildAnnex(p *Profile, in score.Input, d Dates) *Annex {
	if p == nil || in.Festival == nil {
		return nil
	}
	in = in.Normalized()
	f := in.Festival
	pa := p.Parties
	capex, senior, junior := f.Capex(), f.Senior(), f.Junior()
	be, ls := score.BreakEvenOf(in), score.LossStartOf(in)

	a := &Annex{Virtual: true, Notice: AnnexNotice, AsOf: pa.SubscriptionDate}
	add := func(t Table) {
		if t.Notes == nil {
			t.Notes = []string{}
		}
		a.Tables = append(a.Tables, t)
	}

	// 부록 1 — 발행인(SPC) 개요
	add(Table{Key: "issuerOverview", No: "부록 1", Title: "발행인(SPC) 개요", Kind: "keyValue", Items: pa.IssuerItems,
		Notes: []string{"모든 항목은 가상입니다. 식별번호는 실제 번호 꼴을 쓰지 않습니다."}})

	// 부록 2 — 출자 · 조달 구조
	add(Table{Key: "capitalStructure", No: "부록 2", Title: "출자 · 조달 구조", Kind: "table", Unit: "원",
		Columns: []Column{{"tranche", "구분", "text"}, {"holder", "출자자", "text"}, {"instrument", "형태", "text"},
			{"amount", "금액", "won"}, {"share", "비중", "rate"}, {"target", "목표수익 상한", "rate"},
			{"rank", "손실 흡수", "text"}, {"record", "기록", "text"}},
		Rows: []Row{
			{Key: "senior", Cells: map[string]any{"tranche": "관객 선순위", "holder": "관객(일반 투자자)",
				"instrument": "투자계약증권 · " + score.ManwonText(in.UnitPrice) + " × " + commaInt(in.Units) + "주", "amount": senior,
				"share": share(senior, capex), "target": score.RateFromBp(f.SeniorTargetBp), "rank": "2순위(후순위 소진 뒤)",
				"record": "토큰(devnet) · 계좌부(모의)"}},
			{Key: "junior", Cells: map[string]any{"tranche": "금융사 후순위", "holder": pa.JuniorName, "instrument": "SPC 출자(자본금 포함)",
				"amount": junior, "share": share(junior, capex), "target": score.RateFromBp(f.JuniorTargetBp), "rank": "1순위(먼저 흡수 · 보증 아님)",
				"record": "계좌부 · 신탁(모의)"}},
			{Key: "total", Emphasis: true, Cells: map[string]any{"tranche": "합계 = Upside 사업비", "holder": nil, "instrument": nil,
				"amount": capex, "share": score.RateFromBp(score.BpOne), "target": nil, "rank": nil, "record": nil}},
		},
		Notes: []string{"부산광역시 · 위탁 기획사는 출자하지 않습니다. 부산시는 비금전 보강(장소 · 안전 · 교통)만 하고 금전 보증 · 손실보전을 하지 않습니다."}})

	// 부록 3 — 재무상태표
	capital := pa.IssuerCapital
	add(Table{Key: "balanceSheet", No: "부록 3", Title: "재무상태표", Kind: "table", Unit: "원",
		Columns: []Column{{"item", "과목", "text"}, {"atIncorporation", "설립 시점(" + pa.IncorporatedOn + ")", "won"},
			{"afterSubscription", "청약 완료 뒤(예상, " + pa.SubscriptionDate + ")", "won"}},
		Rows: []Row{
			{Key: "cash", Cells: map[string]any{"item": "현금 및 신탁예치금", "atIncorporation": capital, "afterSubscription": capex}},
			{Key: "prepaid", Cells: map[string]any{"item": "선급 사업비", "atIncorporation": int64(0), "afterSubscription": int64(0)}},
			{Key: "assets", Emphasis: true, Cells: map[string]any{"item": "자산 총계", "atIncorporation": capital, "afterSubscription": capex}},
			{Key: "seniorCapital", Cells: map[string]any{"item": "관객 선순위 출자금(투자계약증권)", "atIncorporation": int64(0), "afterSubscription": senior}},
			{Key: "juniorCapital", Cells: map[string]any{"item": "금융사 후순위 출자금(자본금 포함)", "atIncorporation": capital, "afterSubscription": junior}},
			{Key: "total", Emphasis: true, Cells: map[string]any{"item": "부채와 출자 총계", "atIncorporation": capital, "afterSubscription": capex}},
		},
		Notes: []string{"청약금 · 출자금은 신탁사에 분리 보관하고 마일스톤별로 사업비를 인출합니다(부록 6).", "가상 재무 정보 · 감사 받지 않음."}})

	// 부록 4 — 추정 손익계산서
	type col struct {
		key, label string
		bp         int64
	}
	cols := []col{{"s100", "판매율 100%", score.BpOne},
		{"base", score.RateFromBp(in.BaseSellThroughBp).String() + "(기본)", in.BaseSellThroughBp}}
	if be.Exists {
		cols = append(cols, col{"breakEven", be.SellThrough.String() + "(손익분기)", be.SellThrough.Bp})
	}
	if ls.Exists {
		cols = append(cols, col{"lossStart", ls.SellThrough.String() + "(관객 손실 시작)", ls.SellThrough.Bp})
	}
	cols = append(cols, col{"s30", "판매율 30%", 3000})
	columns := []Column{{"item", "과목", "text"}}
	rows := make([]score.FestRow, len(cols))
	for i, c := range cols {
		columns = append(columns, Column{c.key, c.label, "won"})
		rows[i] = f.FestivalAt(c.bp, in.UnitPrice)
	}
	line := func(key, label string, emph bool, typ string, v func(r score.FestRow) any) Row {
		cells := map[string]any{"item": label}
		for i, c := range cols {
			cells[c.key] = v(rows[i])
		}
		return Row{Key: key, Cells: cells, Emphasis: emph, Type: typ}
	}
	add(Table{Key: "incomeProjection", No: "부록 4", Title: "추정 손익계산서(1회차 · 판매율별)", Kind: "table", Unit: "원",
		Columns: columns,
		Rows: []Row{
			line("upgradeSold", p.PassName+" 판매 매수(장)", false, "count", func(r score.FestRow) any { return r.UpgradeSold }),
			line("grossSales", "총판매(부가세 포함)", false, "", func(r score.FestRow) any { return r.GrossSales }),
			line("vat", "(−) 부가세", false, "", func(r score.FestRow) any { return -r.Vat }),
			line("platformFee", "(−) 예매처 수수료", false, "", func(r score.FestRow) any { return -r.PlatformFee }),
			line("royalty", "(−) 부산시 브랜드 로열티", false, "", func(r score.FestRow) any { return -r.Royalty }),
			line("fnbIncome", "(+) 확장 존 F&B 입점수수료", false, "", func(r score.FestRow) any { return r.FnbIncome }),
			line("mdIncome", "(+) 확장 존 MD 마진", false, "", func(r score.FestRow) any { return r.MdIncome }),
			line("recoveryPool", "회수재원(영업수익)", true, "", func(r score.FestRow) any { return r.RecoveryPool }),
			line("capex", "(−) Upside 사업비", false, "", func(r score.FestRow) any { return -r.Capex }),
			line("businessProfit", "사업 손익", true, "", func(r score.FestRow) any { return r.BusinessProfit }),
			line("seniorPayout", "관객 선순위 지급", false, "", func(r score.FestRow) any { return r.Senior.Payout }),
			line("seniorReturn", "관객 수익률", false, "rate", func(r score.FestRow) any { return r.Senior.Return }),
			line("juniorPayout", "금융사 후순위 지급", false, "", func(r score.FestRow) any { return r.Junior.Payout }),
			line("juniorReturn", "금융사 수익률", false, "rate", func(r score.FestRow) any { return r.Junior.Return }),
			line("operatorBonus", "운영사 성과보수", false, "", func(r score.FestRow) any { return r.Operator.Bonus }),
			line("cityFund", "부산 축제기금(초과이익)", false, "", func(r score.FestRow) any { return r.City.Fund }),
			line("cityTotal", "부산시 환원 합계(로열티 + 기금)", true, "", func(r score.FestRow) any { return r.City.Total }),
			line("unrecovered", "미회수 손실", false, "", func(r score.FestRow) any { return r.Waterfall.Unrecovered }),
		},
		Notes: []string{score.WaterfallOrder + ".", "수익률은 1회차 정산 기준(연환산 아님) · 원금 비보장 · 설명용 가정."}})

	// 부록 5 — 사업비 집행 계획
	costs := f.Costs()
	ms := milestoneOf()
	budget := []Row{}
	for _, c := range costs {
		budget = append(budget, Row{Key: c.Key, Cells: map[string]any{"item": c.Label, "amount": c.Amount, "share": share(c.Amount, capex), "milestone": ms[c.Key]}})
	}
	budget = append(budget, Row{Key: "total", Emphasis: true, Cells: map[string]any{"item": "사업비 합계", "amount": capex, "share": score.RateFromBp(score.BpOne), "milestone": nil}})
	add(Table{Key: "budgetPlan", No: "부록 5", Title: "사업비 집행 계획(Upside)", Kind: "table", Unit: "원",
		Columns: []Column{{"item", "항목", "text"}, {"amount", "금액", "won"}, {"share", "비중", "rate"}, {"milestone", "인출 시점", "text"}},
		Rows:    budget,
		Notes:   []string{"장소 · 안전 · 교통은 부산시 비금전 보강이라 사업비에 없습니다. 헤드라이너 개런티는 비공개 추정치입니다."}})

	// 부록 6 — 마일스톤별 사업비 인출
	add(Table{Key: "drawdownPlan", No: "부록 6", Title: "마일스톤별 사업비 인출", Kind: "table", Unit: "원",
		Columns: []Column{{"milestone", "마일스톤", "text"}, {"dday", "시점", "text"}, {"date", "날짜", "date"},
			{"amount", "인출액", "won"}, {"cumulative", "누적", "won"}, {"items", "용도", "text"}, {"control", "확인", "text"}},
		Rows:  drawdown(f, d),
		Notes: []string{"인출은 발행인(SPC) 요청 → 신탁 · 금융사 확인(Maker/Checker) 뒤에만 합니다. 모의."}})

	// 부록 7 — 자금 흐름
	add(Table{Key: "fundFlow", No: "부록 7", Title: "자금 흐름(독립 신탁)", Kind: "table",
		Columns: []Column{{"no", "순서", "text"}, {"stage", "단계", "text"}, {"flow", "돈의 흐름", "text"}, {"control", "통제", "text"}},
		Rows: []Row{
			flowRow("1", "청약", "관객 청약금 → "+pa.TrustName+" 청약금 계좌(분리 보관)", "모집 미달 · 초과청약 환급은 신탁에서"),
			flowRow("2", "배정 · 발행", "배정 확정 → 관객 선순위 토큰 발행(devnet) · "+pa.JuniorName+" 출자금 입금", "배정 Maker/Checker · KYC 지갑만 보유(Transfer Hook)"),
			flowRow("3", "사업비 인출", "신탁 → 마일스톤별 사업비(부록 6)", "발행인 요청 → 신탁 · 금융사 확인"),
			flowRow("4", "판매 · 집계", p.PassName+" 매출 · 확장 존 수수료 → 신탁 매출금 계좌", "예매처 A · POS 모의 연동, 일 1회 판매율 공시"),
			flowRow("5", "정산(D+45)", "회수재원 → 워터폴 순서대로 지급", score.WaterfallOrder),
			flowRow("6", "분배 · 소각", "관객: 토큰 보유분 × 1주당 지급(vKRW 모의) · 금융사 · 운영사 · 부산 축제기금: 계좌부 · 신탁 지급(모의)", "발행인 잔량 부분 소각 → 분배 → 전량 소각 · 청산"),
		},
		Notes: []string{"권리의 정본은 전자등록 계좌부(모의)이고 Solana 는 실행 · 투명성 레이어입니다."}})

	// 부록 8 — 운영사 개요
	add(Table{Key: "operatorOverview", No: "부록 8", Title: "운영사(위탁 기획사) 개요", Kind: "keyValue", Items: pa.OperatorItems,
		Notes: []string{"가상 회사입니다."}})

	// 부록 9 — 운영사 최근 3년 요약 재무
	fin := pa.OperatorFinance
	fcols := []Column{{"item", "과목", "text"}}
	for _, y := range fin {
		fcols = append(fcols, Column{yearKey(y.Year), itoa(int64(y.Year)), "won"})
	}
	frow := func(key, label string, v func(y YearFinancials) int64) Row {
		cells := map[string]any{"item": label}
		for _, y := range fin {
			cells[yearKey(y.Year)] = v(y)
		}
		return Row{Key: key, Cells: cells}
	}
	add(Table{Key: "operatorFinancials", No: "부록 9", Title: "운영사 최근 3년 요약 재무(가상)", Kind: "table", Unit: "원",
		Columns: fcols,
		Rows: []Row{
			frow("revenue", "매출액", func(y YearFinancials) int64 { return y.Revenue }),
			frow("operatingIncome", "영업이익", func(y YearFinancials) int64 { return y.OperatingIncome }),
			frow("netIncome", "당기순이익", func(y YearFinancials) int64 { return y.NetIncome }),
			frow("assets", "자산 총계", func(y YearFinancials) int64 { return y.Assets }),
			frow("liabilities", "부채 총계", func(y YearFinancials) int64 { return y.Liabilities }),
			frow("equity", "자본 총계", func(y YearFinancials) int64 { return y.Equity }),
		},
		Notes: []string{"고정 가상 값 · 감사 받지 않음. 운영사는 SPC 주체가 아니며 이 재무는 SPC 의 상환 재원이 아닙니다."}})

	// 부록 10 — 신탁 개요 · 부록 11 — 외부감사
	add(Table{Key: "trustOverview", No: "부록 10", Title: "신탁 개요", Kind: "keyValue", Items: pa.TrustItems, Notes: []string{"가상 신탁사 · 모의 연동."}})
	add(Table{Key: "audit", No: "부록 11", Title: "외부감사", Kind: "keyValue", Items: pa.AuditItems})
	return a
}

func yearKey(y int) string { return "y" + itoa(int64(y)) }

func flowRow(no, stage, flow, control string) Row {
	return Row{Key: "step" + no, Cells: map[string]any{"no": no, "stage": stage, "flow": flow, "control": control}}
}

// milestoneOf 는 사업비 항목 → 인출 시점 글이다.
func milestoneOf() map[string]string {
	return map[string]string{
		"headliner":    "M2 계약금 50% · M4 잔금 50%",
		"subHeadliner": "M2 계약금 50% · M4 잔금 50%",
		"travelRider":  "M4",
		"stage":        "M3 50% · M4 50%",
		"zoneOps":      "M4",
		"marketing":    "M2 50% · M3 50%",
		"insurance":    "M2",
		"issuance":     "M1",
	}
}

// Evidence 는 사업비 인출 요청의 근거 한 칸이다(발행인(SPC)이 확인해 체크 — api.md §0.15.3).
type Evidence struct {
	Key   string `json:"key"`
	Label string `json:"label"`
}

// Milestone 은 마일스톤 사업비 인출 한 단계다(부록 6 drawdownPlan 과 신탁 인출이 같은 값을 쓴다).
type Milestone struct {
	Key        string     // m1 ~ m4
	No         int        // 1 ~ 4
	Label      string     // "M1 청약 완료 · 발행"
	DDay       string     // "D-120"
	Date       *string    // 축제 시작일 기준(모르면 nil)
	Amount     int64      // 인출액(사업비 항목을 나눔 — 합 = 사업비)
	Cumulative int64      // 누적
	Items      string     // 용도
	Control    string     // 확인
	Evidence   []Evidence // 인출 요청 근거
}

// DrawdownPlan 은 마일스톤 M1~M4 의 인출 계획이다(사업비 항목을 나눠 합이 사업비와 같다).
func DrawdownPlan(f *score.Festival, d Dates) []Milestone {
	amt := map[string]int64{}
	for _, c := range f.Costs() {
		amt[c.Key] = c.Amount
	}
	half := func(k string) int64 { return amt[k] / 2 }
	rest := func(k string) int64 { return amt[k] - amt[k]/2 }
	ms := []Milestone{
		{Key: "m1", Label: "M1 청약 완료 · 발행", DDay: "D-120", Amount: amt["issuance"], Items: "발행 · 신탁 · 공시", Control: "신탁 · 금융사 확인",
			Evidence: []Evidence{{"allocationConfirmed", "청약 · 배정 확정(신탁)"}, {"juniorDeposited", "금융사 A 후순위 출자금 입금(모의)"},
				{"issuanceContract", "발행 · 신탁 · 공시 용역 계약서"}}},
		{Key: "m2", Label: "M2 헤드라이너 출연 계약 · 공연 취소보험", DDay: "D-45",
			Amount: half("headliner") + half("subHeadliner") + amt["insurance"] + half("marketing"),
			Items:  "섭외 계약금 50% · 공연 취소보험 · 해외 마케팅 50%", Control: "계약서 확인 · 수시공시",
			Evidence: []Evidence{{"headlinerContract", "헤드라이너 2팀 출연 계약서"}, {"insurancePolicy", "공연 취소보험 증권"},
				{"disclosureFiled", "D-45 수시공시"}}},
		{Key: "m3", Label: "M3 업그레이드권 판매 시작", DDay: "D-30", Amount: half("stage") + rest("marketing"),
			Items: "스테이지 제작 50% · 해외 마케팅 50%", Control: "판매율 공시 시작",
			Evidence: []Evidence{{"salesOpen", "업그레이드권 판매 시작 · 예매처 연동(모의)"}, {"stageContract", "글로벌 스테이지 제작 계약서"}}},
		{Key: "m4", Label: "M4 행사", DDay: "D-7 ~ D-DAY",
			Amount: rest("headliner") + rest("subHeadliner") + amt["travelRider"] + rest("stage") + amt["zoneOps"],
			Items:  "섭외 잔금 · 항공 · 숙박 · 라이더 · 제작 잔금 · 존 운영", Control: "출연 확인 · 현장 점검",
			Evidence: []Evidence{{"artistArrival", "출연 확인(항공 · 숙박)"}, {"siteInspection", "현장 점검(무대 · 존 운영)"}}},
	}
	offsets := []int{-120, -45, -30, -7}
	var cum int64
	for i := range ms {
		ms[i].No = i + 1
		cum += ms[i].Amount
		ms[i].Cumulative = cum
		if d.StartsOn != nil {
			v := d.StartsOn.AddDate(0, 0, offsets[i]).Format(time.DateOnly)
			ms[i].Date = &v
		}
	}
	return ms
}

// drawdown 은 부록 6 의 줄이다(DrawdownPlan 그대로 + 합계).
func drawdown(f *score.Festival, d Dates) []Row {
	out := []Row{}
	var cum int64
	for _, x := range DrawdownPlan(f, d) {
		cum = x.Cumulative
		var date any
		if x.Date != nil {
			date = *x.Date
		}
		out = append(out, Row{Key: x.Key, Cells: map[string]any{"milestone": x.Label, "dday": x.DDay, "date": date,
			"amount": x.Amount, "cumulative": x.Cumulative, "items": x.Items, "control": x.Control}})
	}
	out = append(out, Row{Key: "total", Emphasis: true, Cells: map[string]any{"milestone": "합계", "dday": nil, "date": nil,
		"amount": cum, "cumulative": nil, "items": nil, "control": nil}})
	return out
}
