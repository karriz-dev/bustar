package notify

import (
	"errors"
	"sync"
)

// Kind 는 구독 종류다.
type Kind int

// 구독 종류.
const (
	KindInvestor Kind = iota // 투자자 알림(/me/stream) — 계정별로 받는다
	KindOps                  // 콘솔 실시간(/admin/stream) — 모든 콘솔 구독자가 받는다
)

// String 은 로그용 이름이다.
func (k Kind) String() string {
	if k == KindOps {
		return "ops"
	}
	return "investor"
}

// Message 는 스트림에 쓸 한 건이다.
type Message struct {
	ID    int64  // 알림 id(0 이면 id 줄을 쓰지 않는다 — ops)
	Event string // notification · ops
	Data  []byte // JSON 한 줄
}

// 구독 오류.
var (
	ErrUserLimit   = errors.New("계정당 동시 연결 상한")
	ErrGlobalLimit = errors.New("전체 동시 연결 상한")
	ErrClosed      = errors.New("허브가 닫힘(서버 종료 중)")
)

// 끊는 까닭(Sub.Reason).
const (
	ReasonClosed   = "closed"      // 구독자가 스스로 끝냄
	ReasonSlow     = "slow"        // 버퍼가 차서 허브가 끊음 — 클라이언트는 Last-Event-ID 로 다시 붙는다
	ReasonShutdown = "shutdown"    // 서버 종료
	ReasonGone     = "client_gone" // 연결이 닫힌 것을 알아챔(프록시가 끊음) — 자리를 바로 돌려준다
)

// Sub 는 구독자 하나(스트림 연결 하나)다. 메시지는 C 로, 허브가 끊으면 Done 이 닫힌다(C 는 닫지 않는다).
type Sub struct {
	UserID string
	Kind   Kind
	ch     chan Message
	done   chan struct{}
	once   sync.Once
	reason string
}

// C 는 받을 메시지다.
func (s *Sub) C() <-chan Message { return s.ch }

// Done 은 허브가 이 구독을 끊으면 닫힌다.
func (s *Sub) Done() <-chan struct{} { return s.done }

// Reason 은 끊은 까닭이다(Done 이 닫힌 뒤에만 읽는다).
func (s *Sub) Reason() string { return s.reason }

func (s *Sub) finish(reason string) {
	s.once.Do(func() {
		s.reason = reason
		close(s.done)
	})
}

// Hub 는 프로세스 안의 구독자 목록이다. Publish 는 막지 않는다 — 버퍼가 찬 구독자는 끊는다(다른 요청을 막지 않게).
type Hub struct {
	mu      sync.Mutex
	perUser int
	max     int
	buffer  int
	users   map[string]map[*Sub]struct{}
	ops     map[*Sub]struct{}
	total   int
	closed  bool
}

// NewHub 는 허브를 만든다. perUser · max 는 동시 연결 상한(계정당 · 전체, 두 종류를 합해 센다), buffer 는 구독자마다의
// 메시지 버퍼다.
func NewHub(perUser, max, buffer int) *Hub {
	return &Hub{perUser: max0(perUser, 5), max: max0(max, 500), buffer: max0(buffer, 64),
		users: map[string]map[*Sub]struct{}{}, ops: map[*Sub]struct{}{}}
}

func max0(v, def int) int {
	if v <= 0 {
		return def
	}
	return v
}

// Limits 는 (계정당, 전체) 상한이다.
func (h *Hub) Limits() (int, int) { return h.perUser, h.max }

// Subscribe 는 구독을 더한다. 상한을 넘으면 ErrUserLimit · ErrGlobalLimit, 종료 중이면 ErrClosed.
func (h *Hub) Subscribe(userID string, kind Kind) (*Sub, error) {
	return h.SubscribeLimit(userID, kind, 0)
}

// SubscribeLimit 은 계정당 상한을 perUser 로 바꿔 구독한다(0 이하면 허브 기본값). 공개 데모 계정은 여럿이 함께 써서
// 상한을 크게 둔다(api 가 정한다). 전체 상한은 그대로.
func (h *Hub) SubscribeLimit(userID string, kind Kind, perUser int) (*Sub, error) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.closed {
		return nil, ErrClosed
	}
	if perUser <= 0 {
		perUser = h.perUser
	}
	if len(h.users[userID]) >= perUser {
		return nil, ErrUserLimit
	}
	if h.total >= h.max {
		return nil, ErrGlobalLimit
	}
	s := &Sub{UserID: userID, Kind: kind, ch: make(chan Message, h.buffer), done: make(chan struct{})}
	if h.users[userID] == nil {
		h.users[userID] = map[*Sub]struct{}{}
	}
	h.users[userID][s] = struct{}{}
	if kind == KindOps {
		h.ops[s] = struct{}{}
	}
	h.total++
	return s, nil
}

// removeLocked 는 목록에서 뺀다(있었으면 true).
func (h *Hub) removeLocked(s *Sub) bool {
	set, ok := h.users[s.UserID]
	if !ok {
		return false
	}
	if _, ok := set[s]; !ok {
		return false
	}
	delete(set, s)
	if len(set) == 0 {
		delete(h.users, s.UserID)
	}
	delete(h.ops, s)
	h.total--
	return true
}

// Unsubscribe 는 구독을 뺀다(여러 번 불러도 된다).
func (h *Hub) Unsubscribe(s *Sub) {
	h.mu.Lock()
	h.removeLocked(s)
	h.mu.Unlock()
	s.finish(ReasonClosed)
}

// Drop 은 연결이 이미 닫힌 구독을 바로 뺀다(쓰기 고루틴은 Done 으로 알고 끝난다). 이미 빠졌으면 아무것도 하지 않는다.
// 살아 있는 연결을 밀어내는 데 쓰지 않는다 — 닫힌 것을 알아챘을 때만.
func (h *Hub) Drop(s *Sub, reason string) {
	h.mu.Lock()
	removed := h.removeLocked(s)
	h.mu.Unlock()
	if removed {
		s.finish(reason)
	}
}

// sendLocked 는 막지 않고 보낸다. 버퍼가 차면 그 구독자를 끊는다.
func (h *Hub) sendLocked(s *Sub, m Message) bool {
	select {
	case s.ch <- m:
		return true
	default:
		h.removeLocked(s)
		s.finish(ReasonSlow)
		return false
	}
}

// Publish 는 그 계정의 투자자 구독자에게 보낸다. 보낸 구독자 수를 돌려준다.
func (h *Hub) Publish(userID string, m Message) int {
	h.mu.Lock()
	defer h.mu.Unlock()
	n := 0
	for s := range h.users[userID] {
		if s.Kind == KindInvestor && h.sendLocked(s, m) {
			n++
		}
	}
	return n
}

// PublishOps 는 모든 콘솔 구독자에게 보낸다.
func (h *Hub) PublishOps(m Message) int {
	h.mu.Lock()
	defer h.mu.Unlock()
	n := 0
	for s := range h.ops {
		if h.sendLocked(s, m) {
			n++
		}
	}
	return n
}

// HasOps 는 콘솔 구독자가 있는가(없으면 ops 메시지를 만들지 않아도 된다).
func (h *Hub) HasOps() bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	return len(h.ops) > 0
}

// Count 는 그 계정의 지금 연결 수다.
func (h *Hub) Count(userID string) int {
	h.mu.Lock()
	defer h.mu.Unlock()
	return len(h.users[userID])
}

// Total 은 전체 연결 수다.
func (h *Hub) Total() int {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.total
}

// Close 는 서버 종료 때 모든 구독을 끊는다(스트림이 bye 를 쓰고 닫힌다 — graceful shutdown 이 막히지 않게).
// 뒤의 Subscribe 는 ErrClosed.
func (h *Hub) Close() {
	h.mu.Lock()
	h.closed = true
	var all []*Sub
	for _, set := range h.users {
		for s := range set {
			all = append(all, s)
		}
	}
	h.users, h.ops, h.total = map[string]map[*Sub]struct{}{}, map[*Sub]struct{}{}, 0
	h.mu.Unlock()
	for _, s := range all {
		s.finish(ReasonShutdown)
	}
}
