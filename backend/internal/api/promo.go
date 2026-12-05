package api

import (
	"bytes"
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/gofiber/fiber/v3"

	"github.com/karriz-dev/bustar/backend/internal/agent"
	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/promo"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

// ── T10 홍보 문구 3분류(api.md §5.5) ─────────────────────
//
// 규칙(internal/promo)이 분류의 바닥을 정하고 STAR Agent 는 더 엄한 쪽으로만 올린다. 위험 고지 문구는 규칙이
// 승인 대상(구조 설계 확정) 채점 기록의 핵심값으로 만든다. 심사 기록은 덧붙이기만 한다.

var errPromoNotFound = newErr(http.StatusNotFound, "PROMO_NOT_FOUND", "홍보 문구를 찾을 수 없습니다.")

type promoReviewDTO struct {
	Category       labeled         `json:"category"`
	Handling       labeled         `json:"handling"`
	Reason         string          `json:"reason"`
	Matched        []string        `json:"matched"`
	RequiredNotice string          `json:"requiredNotice"`
	Suggestion     string          `json:"suggestion"`
	RuleCategory   string          `json:"ruleCategory"`
	LLMCategory    string          `json:"llmCategory"`
	ReviewedAt     time.Time       `json:"reviewedAt"`
	ReviewedBy     *string         `json:"reviewedBy"`
	Agent          json.RawMessage `json:"agent"`
}

type promoItemDTO struct {
	Code      string          `json:"code"`
	Format    string          `json:"format"`
	Text      string          `json:"text"`
	IsSeed    bool            `json:"isSeed"`
	CreatedAt time.Time       `json:"createdAt"`
	Review    *promoReviewDTO `json:"review"`
}

type adsSummary struct {
	Total        int `json:"total"`
	EventPromo   int `json:"eventPromo"`
	InvestmentAd int `json:"investmentAd"`
	Rejected     int `json:"rejected"`
	Pending      int `json:"pending"`
}

func toPromoItem(p store.Promo, r *store.AdReview) promoItemDTO {
	it := promoItemDTO{Code: p.Code, Format: p.Format, Text: p.Text, IsSeed: p.IsSeed, CreatedAt: p.CreatedAt}
	if r != nil {
		cat := promo.Category(r.Category)
		hc, hl := cat.Handling()
		matched := []string{}
		_ = json.Unmarshal(r.Matched, &matched)
		if matched == nil {
			matched = []string{}
		}
		agentJSON := json.RawMessage(r.Agent)
		if len(agentJSON) == 0 {
			agentJSON = json.RawMessage(`null`)
		}
		it.Review = &promoReviewDTO{Category: labeled{string(cat), cat.Label()}, Handling: labeled{hc, hl}, Reason: r.Reason,
			Matched: matched, RequiredNotice: r.RequiredNotice, Suggestion: r.Suggestion, RuleCategory: r.RuleCategory,
			LLMCategory: r.LLMCategory, ReviewedAt: r.CreatedAt, ReviewedBy: r.CreatedBy, Agent: agentJSON}
	}
	return it
}

func summarizeAds(items []promoItemDTO) adsSummary {
	s := adsSummary{Total: len(items)}
	for _, it := range items {
		if it.Review == nil {
			s.Pending++
			continue
		}
		switch promo.Category(it.Review.Category.Code) {
		case promo.EventPromo:
			s.EventPromo++
		case promo.InvestmentAd:
			s.InvestmentAd++
		case promo.Rejected:
			s.Rejected++
		}
	}
	return s
}

// promoItems 는 종목의 문구 목록(코드 순, 마지막 심사 포함)과 요약이다.
func (s *server) promoItems(c fiber.Ctx, eventID string) ([]promoItemDTO, adsSummary, error) {
	ps, latest, err := s.Store.ListPromos(c.Context(), eventID)
	if err != nil {
		return nil, adsSummary{}, err
	}
	items := make([]promoItemDTO, 0, len(ps))
	for _, p := range ps {
		var r *store.AdReview
		if v, ok := latest[p.ID]; ok {
			r = &v
		}
		items = append(items, toPromoItem(p, r))
	}
	return items, summarizeAds(items), nil
}

// listPromos 는 GET /api/v1/events/:id/promos — LLM 없음.
func (s *server) listPromos(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	items, sum, err := s.promoItems(c, ev.ID)
	if err != nil {
		return err
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(fiber.Map{"event": toLabeledEvent(ev), "items": items, "summary": sum, "disclosure": disclosure})
}

// promoKeyFigures 는 위험 고지에 쓸 핵심값이다(구조 설계 확정 기록, 없으면 마지막 채점 기록).
func (s *server) promoKeyFigures(c fiber.Ctx, eventID string) (score.KeyFigures, error) {
	var kf score.KeyFigures
	run, err := s.Store.LatestScoreRun(c.Context(), eventID, "structured")
	if errors.Is(err, store.ErrNotFound) {
		run, err = s.Store.LatestScoreRun(c.Context(), eventID, "")
	}
	if errors.Is(err, store.ErrNotFound) {
		return kf, nil
	}
	if err != nil {
		return kf, err
	}
	var res score.Result
	if err := json.Unmarshal(run.Result, &res); err != nil {
		return kf, err
	}
	return res.KeyFigures, nil
}

// reviewPromos 는 문구들을 동시에 분류하고(규칙 바닥 + LLM) 심사 기록을 덧붙인다.
func (s *server) reviewPromos(c fiber.Ctx, ev *store.Event, ps []store.Promo) error {
	if len(ps) == 0 {
		return nil
	}
	kf, err := s.promoKeyFigures(c, ev.ID)
	if err != nil {
		return err
	}
	facts := eventFacts(ev)
	who := caller(c)
	actor := PrincipalFrom(c).UserID
	reviews := make([]store.AdReview, len(ps))
	errs := make([]error, len(ps))
	var wg sync.WaitGroup
	for i, p := range ps {
		wg.Add(1)
		go func() {
			defer wg.Done()
			in := agent.PromoInput{Event: facts, Code: p.Code, Format: p.Format, Text: p.Text}
			out, meta, _, err := agent.ClassifyPromo(c.Context(), s.Agent, who, in)
			if err != nil {
				errs[i] = err
				return
			}
			rule := promo.Classify(p.Text, p.Format)
			cat := rule.Category
			llm := ""
			reason := out.Reason
			if meta.Source != agent.SourceFallback {
				llm = string(out.Category)
				cat = promo.Stricter(rule.Category, out.Category)
				if cat != out.Category { // LLM 이 규칙보다 낮게 봤다 — 까닭은 규칙 문장
					reason = promo.Reason(rule)
				}
			}
			suggestion := ""
			if cat == promo.Rejected {
				suggestion = out.Suggestion
			}
			matched, _ := json.Marshal(rule.Matched)
			metaJSON, _ := json.Marshal(meta)
			reviews[i] = store.AdReview{PromoID: p.ID, EventID: ev.ID, Category: string(cat), RuleCategory: string(rule.Category),
				LLMCategory: llm, Reason: reason, Matched: matched, RequiredNotice: promo.RequiredNotice(cat, kf),
				Suggestion: suggestion, Agent: metaJSON, CreatedBy: &actor}
		}()
	}
	wg.Wait()
	for _, e := range errs {
		if e != nil {
			return e
		}
	}
	return s.Store.InsertAdReviews(c.Context(), reviews)
}

func (s *server) promoOpen(ev *store.Event, action string) error {
	if st := domain.Status(ev.Status); !domain.PromoReviewOpen(st) {
		return stateConflict(st, action, "홍보 문구 심사는 신고서 작성 · 광고 심사 상태에서만 합니다. 지금 상태: "+st.Label()+".")
	}
	return nil
}

type promoReviewRequest struct {
	Codes []string `json:"codes"`
}

// reviewPromosHandler 는 POST /api/v1/events/:id/promos/review — codes 없으면 아직 심사하지 않은 문구 모두.
func (s *server) reviewPromosHandler(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	var req promoReviewRequest
	if len(bytes.TrimSpace(c.Body())) > 0 {
		if err := decodeJSON(c, &req); err != nil {
			return err
		}
	}
	if err := s.promoOpen(ev, "review_promos"); err != nil {
		return err
	}
	ps, latest, err := s.Store.ListPromos(c.Context(), ev.ID)
	if err != nil {
		return err
	}
	var pick []store.Promo
	if len(req.Codes) == 0 {
		for _, p := range ps {
			if _, done := latest[p.ID]; !done {
				pick = append(pick, p)
			}
		}
	} else {
		for _, code := range req.Codes {
			i := slices.IndexFunc(ps, func(p store.Promo) bool { return p.Code == code })
			if i < 0 {
				return &Error{Status: errPromoNotFound.Status, Code: errPromoNotFound.Code, Message: errPromoNotFound.Message,
					Details: map[string]any{"code": code}}
			}
			if !slices.ContainsFunc(pick, func(p store.Promo) bool { return p.Code == code }) {
				pick = append(pick, ps[i])
			}
		}
	}
	if err := s.reviewPromos(c, ev, pick); err != nil {
		return err
	}
	items, sum, err := s.promoItems(c, ev.ID)
	if err != nil {
		return err
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(fiber.Map{"event": toLabeledEvent(ev), "items": items, "summary": sum, "disclosure": disclosure})
}

type promoCreateRequest struct {
	Text   string `json:"text"`
	Format string `json:"format"`
}

// createPromo 는 POST /api/v1/events/:id/promos — 즉석 문구를 더하고(같은 글이면 그 문구) 바로 분류한다.
func (s *server) createPromo(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	var req promoCreateRequest
	if err := decodeJSON(c, &req); err != nil {
		return err
	}
	req.Text, req.Format = strings.TrimSpace(req.Text), strings.TrimSpace(req.Format)
	var fe []score.FieldError
	if n := utf8.RuneCountInString(req.Text); n < 1 || n > 200 {
		fe = append(fe, score.FieldError{Field: "text", Message: "문구는 1~200자로 적어 주세요."})
	}
	if utf8.RuneCountInString(req.Format) > 40 {
		fe = append(fe, score.FieldError{Field: "format", Message: "형식은 40자 이하로 적어 주세요."})
	}
	if len(fe) > 0 {
		return validationErr(fe)
	}
	if req.Format == "" {
		req.Format = "즉석 문구"
	}
	if err := s.promoOpen(ev, "create_promo"); err != nil {
		return err
	}
	p, _, err := s.Store.AddPromo(c.Context(), ev.ID, req.Format, req.Text, PrincipalFrom(c).UserID)
	if err != nil {
		return err
	}
	if err := s.reviewPromos(c, ev, []store.Promo{*p}); err != nil {
		return err
	}
	items, sum, err := s.promoItems(c, ev.ID)
	if err != nil {
		return err
	}
	var item promoItemDTO
	for _, it := range items {
		if it.Code == p.Code {
			item = it
		}
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.Status(http.StatusCreated).JSON(fiber.Map{"event": toLabeledEvent(ev), "item": item, "summary": sum, "disclosure": disclosure})
}
