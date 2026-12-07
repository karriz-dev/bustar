// 모션그래픽 값 파일 만들기: 녹화 런의 API 응답(rec/v7/*/api/*.json)에서 v7/assets/mg/values.json(valuesSource: "run")을 만든다.
// 손으로 숫자를 적지 않는다. 화면 자리(rects)만 녹화 프레임에서 잰 값을 tools/mg-rects.json 에서 읽는다(없으면 자리표시 값의 rects).
// 사용: node tools/mg-values.mjs [rec 폴더 — 기본 rec/v7]
import fs from "node:fs";
import path from "node:path";

const HERE = new URL("..", import.meta.url).pathname;
const REC = path.resolve(HERE, process.argv[2] || "rec/v7");
const OUT = path.join(HERE, "v7/assets/mg/values.json");
const body = (p) => JSON.parse(fs.readFileSync(path.join(REC, p), "utf8")).body;
const raw = (p) => JSON.parse(fs.readFileSync(path.join(REC, p), "utf8"));
const six = (s) => String(s).slice(0, 6);
const need = (v, what) => { if (v === undefined || v === null || Number.isNaN(v)) throw new Error(`값 없음: ${what}`); return v; };

const issue = body("t6/api/01-POST-events_BRF27_issue.json").chain;
const deliver = body("t6/api/02-POST-events_BRF27_allocation_deliver.json").lines;
const reject = body("t7/api/01-POST-events_BRF27_chain_transfers.json").chain;
const trustFunded = raw("t8/api/trust-before.json");
const trustDrawn = raw("t8/api/trust-after.json");
const settle = body("t10/api/02-POST-events_BRF27_settle.json").settlement;
const dist = body("t11/api/01-POST-events_BRF27_distribute.json");
const close = body("t11/api/02-POST-events_BRF27_close.json").chain;
const tb = (t) => t.body ?? t;

if (issue.source !== "live" || reject.source !== "live" || dist.distribution.source !== "live" || close.source !== "live")
  throw new Error("체인 응답이 live 가 아닙니다(replay 면 꼬리표를 바꿔야 함)");

const line = (u) => need(deliver.find((l) => l.investor.username === u), `배정분 전송 ${u}`);
const A = line("investor-a"), B = line("investor-b");
const holder = (u) => need(dist.distribution.holders.find((h) => h.label === u), `분배 ${u}`);
const supply = Number(need(issue.detail.security.requestedSupply, "requestedSupply"));
const hookWallet = (reject.error.hookLog.match(/wallet=(\w+)/) || [])[1];
const hookAmount = Number((reject.error.hookLog.match(/amount=(\d+)/) || [])[1]);

const tf = tb(trustFunded), td = tb(trustDrawn);
const wf = settle.waterfall;
const drawdowns = td.drawdowns.map((d) => ({
  m: `M${d.no}`,
  when: d.dday,
  label: d.label.replace(/^M\d+\s*/, ""),
  amount: d.amount,
}));
const payees = [...new Set(td.drawdowns.map((d) => d.payee))];
if (payees.length !== 1) throw new Error(`받는 곳이 하나가 아님: ${payees.join(" / ")}`);
const lp = (label) => need(dist.distribution.ledgerPayments.find((p) => p.label === label), `신탁 지급 ${label}`);
const preBurn = dist.preBurn.detail.burn;
const finalBurn = close.detail.burn;

const placeholder = JSON.parse(fs.readFileSync(path.join(HERE, "v7/mg-values.placeholder.json"), "utf8"));
const rectsFile = path.join(HERE, "tools/mg-rects.json");
const rects = fs.existsSync(rectsFile) ? JSON.parse(fs.readFileSync(rectsFile, "utf8")) : placeholder.rects;

const V = {
  valuesSource: "run",
  film: true,
  note: `녹화 런 ${path.relative(HERE, REC)} 의 API 응답에서 tools/mg-values.mjs 로 만듦(${new Date().toISOString()}). rects 는 ${fs.existsSync(rectsFile) ? "tools/mg-rects.json(녹화 프레임에서 잼)" : "자리표시"}`,
  steps: ["발행", "투자", process.env.STEP3_LABEL || "환매", "분배금 입금", "소각"],
  supply,
  mint6: six(issue.mint),
  issuerRemain: supply - A.units - B.units,
  a: { units: A.units, pk6: six(A.investor.wallet.publicKey), payout: holder("investor-a").amount },
  b: { units: B.units, pk6: six(B.investor.wallet.publicKey), payout: holder("investor-b").amount },
  hook: { amount: hookAmount, x6: six(need(hookWallet, "hookLog wallet")), customCode: reject.error.customCode, code: reject.error.code, sig6: six(reject.signature) },
  trust: {
    account: tf.account.name,
    trustee: tf.account.trustee,
    payee: payees[0],
    balanceBefore: tf.balance,
    balanceAfter: td.balance,
  },
  drawdown: drawdowns,
  waterfall: {
    recoveryPool: wf.recoveryPool,
    capex: wf.capex,
    steps: wf.steps.map((s) => s.amount),
    seniorPayout: wf.senior.payout,
    seniorUnits: wf.senior.units,
    perUnit: wf.senior.perUnitPayout,
  },
  ledger: [
    { name: lp("금융사 후순위").holder, amount: lp("금융사 후순위").amount },
    { name: lp("운영사 성과보수").holder, amount: lp("운영사 성과보수").amount },
    // 부산 몫은 로열티 + 초과이익 축제기금의 합(신탁 원장에서는 두 줄). 워터폴 ⑥ "부산 축제기금"(기금만)과 헷갈리지 않게 이름은 정산 응답의 city.label("부산시 환원")
    { name: `${wf.city.label} (가상)`, amount: lp("부산 축제기금 환원").amount, assumption: true,
      parts: [{ name: "로열티", amount: wf.city.royalty }, { name: "축제기금", amount: wf.city.fund }] },
  ],
  burn: { preBurn: Number(preBurn.totalBurned), remain: Number(preBurn.supplyAfter), supplyAfter: Number(finalBurn.supplyAfter), sig6: six(close.signature) },
  rects,
  end: placeholder.end,
};

// 서로 맞아야 하는 값(mg-sync 도 다시 본다)
if (V.issuerRemain !== Number(reject.detail.before.from.balance)) throw new Error(`발행인 잔량 ${V.issuerRemain} ≠ 거부 전 발행인 잔액 ${reject.detail.before.from.balance}`);
if (V.burn.preBurn !== V.issuerRemain) throw new Error("분배 전 소각 수량 ≠ 발행인 잔량");
if (V.a.payout !== V.a.units * V.waterfall.perUnit || V.b.payout !== V.b.units * V.waterfall.perUnit) throw new Error("분배액 ≠ 보유 × 1주당");
if (dist.distribution.perUnitPayout !== V.waterfall.perUnit) throw new Error("분배 1주당 ≠ 정산 1주당");
if (V.ledger[2].amount !== wf.city.total) throw new Error("부산 환원 합계 불일치");

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(V, null, 2) + "\n");
console.log(`만듦 ${path.relative(HERE, OUT)}`);
console.log(JSON.stringify({ supply: V.supply, mint6: V.mint6, a: V.a, b: V.b, hook: V.hook, trust: V.trust, drawdown: V.drawdown, perUnit: V.waterfall.perUnit, ledger: V.ledger.map((l) => [l.name, l.amount]), burn: V.burn }, null, 1));
