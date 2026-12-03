package api

import (
	"errors"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"

	"github.com/karriz-dev/bustar/backend/internal/store"
)

// publicEventDTO 는 로그인 없이 읽는 종목 꼴이다(투자자 웹뷰 · 공유 링크).
// 인증된 Event(§4.3)에서 내부 칸을 뺀 허용 목록이다 — 칸을 더할 때는 여기에 하나씩 적는다(api.md §5.1).
// 뺀 칸: input(채점 입력 — 협상 중 상태 · 내부 판단), latestScore(내부 심사 점수 · 판정),
// allowedActions(콘솔 업무 흐름), inputVersion · isSeed(내부 관리 값).
type publicEventDTO struct {
	ID            string      `json:"id"`
	Code          string      `json:"code"`
	Name          string      `json:"name"`
	Scene         string      `json:"scene"`
	VenueName     string      `json:"venueName"`
	StartsOn      *string     `json:"startsOn"`
	EndsOn        *string     `json:"endsOn"`
	LiquidationOn *string     `json:"liquidationOn"`
	Summary       string      `json:"summary"`
	Status        labeled     `json:"status"`
	Offering      offeringDTO `json:"offering"`
	Disclosure    Disclosure  `json:"disclosure"`
	CreatedAt     time.Time   `json:"createdAt"`
	UpdatedAt     time.Time   `json:"updatedAt"`
}

func toPublicEventDTO(ev *store.Event) (publicEventDTO, error) {
	in, err := decodeInput(ev)
	if err != nil {
		return publicEventDTO{}, err
	}
	return publicEventDTO{
		ID: ev.ID, Code: ev.Code, Name: ev.Name, Scene: ev.Scene, VenueName: ev.VenueName,
		StartsOn: dateStr(ev.StartsOn), EndsOn: dateStr(ev.EndsOn), LiquidationOn: dateStr(ev.LiquidationOn),
		Summary: ev.Summary, Status: statusLabeled(ev.Status),
		Offering:   offeringDTO{UnitPrice: in.UnitPrice, Units: in.Units, Amount: in.Offering()},
		Disclosure: disclosure, CreatedAt: ev.CreatedAt, UpdatedAt: ev.UpdatedAt,
	}, nil
}

// publicCache 는 공개 응답의 캐시 머리다. 상태가 데모 중에 바뀌므로 매번 확인하게 한다.
const publicCache = "no-cache"

// publicListEvents 는 GET /api/v1/public/events?page=&pageSize= — 로그인 없음, IP 당 횟수 제한.
func (s *server) publicListEvents(c fiber.Ctx) error {
	page := fiber.Query[int](c, "page", 1)
	size := fiber.Query[int](c, "pageSize", 20)
	if page < 1 || size < 1 || size > 100 {
		return badRequest("page 는 1 이상, pageSize 는 1~100 으로 적어 주세요.")
	}
	evs, total, err := s.Store.ListEvents(c.Context(), store.Page{Page: page, PageSize: size})
	if err != nil {
		return err
	}
	items := make([]publicEventDTO, 0, len(evs))
	for i := range evs {
		d, err := toPublicEventDTO(&evs[i])
		if err != nil {
			return err
		}
		items = append(items, d)
	}
	c.Set(fiber.HeaderCacheControl, publicCache)
	return c.JSON(fiber.Map{"items": items, "page": page, "pageSize": size, "total": total})
}

// publicGetEvent 는 GET /api/v1/public/events/:code — 종목 코드(예: WAVE-27, 대소문자 무관)로 하나.
func (s *server) publicGetEvent(c fiber.Ctx) error {
	code := strings.ToUpper(strings.TrimSpace(c.Params("code")))
	if !codeRe.MatchString(code) {
		return errEventNotFound
	}
	ev, err := s.Store.GetEventByCode(c.Context(), code)
	if errors.Is(err, store.ErrNotFound) {
		return errEventNotFound
	}
	if err != nil {
		return err
	}
	d, err := toPublicEventDTO(ev)
	if err != nil {
		return err
	}
	c.Set(fiber.HeaderCacheControl, publicCache)
	return c.JSON(d)
}
