// 정가네 가계부 — 카드 청구할인 건을 '☑️ 실청구 정산' 버튼 한 번으로 실청구 금액에 맞추고,
// 다시 누르면 원금으로 되돌리는지 검증한다. 할인 문구가 없는 일반 지출은 그대로여야 한다.
import { JSDOM } from "jsdom";
import { budget } from "./supabase-stub.js";

const dom = new JSDOM("<!doctype html><html><head></head><body><div id=\"app\"></div></body></html>", {
  url: "https://family.test/",
  pretendToBeVisual: true
});

const { window } = dom;
global.window = window;
global.document = window.document;
Object.defineProperty(globalThis, "navigator", { value: window.navigator, configurable: true });
global.HTMLElement = window.HTMLElement;
global.Node = window.Node;
global.MutationObserver = window.MutationObserver;
global.FormData = window.FormData;
global.localStorage = window.localStorage;
global.history = window.history;
global.location = window.location;
global.Event = window.Event;
global.MouseEvent = window.MouseEvent;

const alerts = [];
const confirms = [];
const confirmAnswers = [];
window.alert = message => alerts.push(String(message));
window.confirm = message => {
  confirms.push(String(message));
  return confirmAnswers.length ? confirmAnswers.shift() : true;
};
global.alert = window.alert;
global.confirm = window.confirm;

const errors = [];
window.addEventListener("error", event => errors.push(String(event.error || event.message)));
process.on("unhandledRejection", reason => errors.push("unhandledRejection: " + reason));

const tick = (ms = 40) => new Promise(resolve => setTimeout(resolve, ms));
const text = () => window.document.querySelector("#app").textContent.replace(/\s+/g, " ");
const click = async element => {
  element.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await tick(70);
};

function assert(condition, label) {
  if (!condition) {
    console.error("✗ " + label);
    process.exitCode = 1;
  } else {
    console.log("✓ " + label);
  }
}

const YEAR = new Date().getFullYear();
const date = (month, day) => `${YEAR}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

budget.budget_settings.length = 0;
budget.budget_settings.push({
  family_id: "preview-family",
  budget_year: YEAR,
  monthly_budget: 1897090,
  initial_balance: 0
});

// 실제 12월 신한카드 청구할인 7건 중 대표 4가지 메모 모양 + 일반 지출 1건.
const seeds = [
  {
    id: "billing-kt",
    title: "KT통신요금 자동납부",
    amount: 5430,
    memo: "신한카드 Mr.Life 12/11 · 월납(공과금·통신) 10% 예상 543원(청구 예상 4,887원)"
  },
  {
    id: "billing-homeplus",
    title: "홈플러스 익스프레스",
    amount: 20690,
    memo: "신한카드 (9,930원 쿠폰할인) · [할인예상: 2,069원 | 실청구 18,621원]"
  },
  {
    id: "billing-pharmacy",
    title: "하늘샘약국 파스",
    amount: 2500,
    memo: "신한카드 · [할인예상: 250원 | 실청구 2,250원]"
  },
  {
    id: "billing-ent",
    name: "장성호이비인후과",
    title: "장성호이비인후과(나 부비동염)",
    amount: 5600,
    memo: "신한카드 Mr.Life 12/3 · 병원/약국(560원 할인, 5,040원 청구)"
  },
  {
    id: "billing-mask",
    title: "G마켓 애들 마스크 200매",
    amount: 10000,
    memo: "신한카드 Mr.Life 12/6 · 온라인쇼핑(1,000원 할인 예상)"
  },
  {
    id: "plain-cash",
    title: "붕어빵",
    amount: 4000,
    memo: "현금 지출 12/8"
  }
];

budget.budget_transactions.length = 0;
seeds.forEach((seed, index) => {
  budget.budget_transactions.push({
    id: seed.id,
    family_id: "preview-family",
    type: "expense",
    category: "식비·생필품",
    title: seed.title,
    amount: seed.amount,
    transaction_date: date(12, 14 - index),
    is_received: true,
    memo: seed.memo
  });
});
budget.budget_transactions.push({
  id: "income-1",
  family_id: "preview-family",
  type: "income",
  category: "앱테크",
  title: "앱테크 수익",
  amount: 2600,
  transaction_date: date(12, 14),
  is_received: true,
  memo: "1,000원 할인 예상"
});

await import("./app.bundle.js");
await tick(20);

const preview = window.__famPreview;
preview.setSession();
await preview.openSectionByName("가계부");
await tick(90);

const itemById = id =>
  [...window.document.querySelectorAll(".budget-item")]
    .find(item => item.querySelector(`[data-settle-expense="${id}"]`) || item.textContent.includes(
      (seeds.find(seed => seed.id === id) || {}).title || "\u0000"
    ));
const settleButton = id => window.document.querySelector(`[data-settle-expense="${id}"]`);
const rowAmount = id => {
  const row = window.document.querySelector(`[data-edit-expense="${id}"]`)?.closest(".budget-item");
  return row ? row.querySelector(".budget-item-side strong").textContent.trim() : null;
};
const dbRow = id => budget.budget_transactions.find(row => row.id === id);
const totalExpense = () => budget.budget_transactions
  .filter(row => row.type === "expense" && String(row.transaction_date).startsWith(`${YEAR}-12`))
  .reduce((sum, row) => sum + Number(row.amount), 0);

assert(!errors.length, "오류 없이 가계부가 열린다" + (errors.length ? " — " + errors.join(" / ") : ""));

const allButtons = window.document.querySelectorAll("[data-settle-expense]");
assert(allButtons.length === 5, "할인 문구가 있는 지출 5건에만 정산 버튼이 붙는다 — " + allButtons.length + "개");
assert(!window.document.querySelector('[data-settle-expense="plain-cash"]'), "일반 지출(현금)에는 정산 버튼이 없다");
assert(!window.document.querySelector('[data-settle-expense="income-1"]'), "수입 내역에는 정산 버튼이 없다");

// ── 예상 실청구 안내 문구
const noteOf = id => {
  const button = settleButton(id);
  const line = button && button.closest(".budget-billing");
  return line ? line.querySelector(".budget-billing-note").textContent.replace(/\s+/g, " ").trim() : "";
};
assert(noteOf("billing-kt") === "예상 실청구 4,887원 · 할인 -543원", "청구 예상 메모 → 예상 실청구 4,887원 — " + noteOf("billing-kt"));
assert(noteOf("billing-homeplus") === "예상 실청구 18,621원 · 할인 -2,069원", "표준 태그 메모 → 예상 실청구 18,621원 — " + noteOf("billing-homeplus"));
assert(noteOf("billing-pharmacy") === "예상 실청구 2,250원 · 할인 -250원", "약국 메모 → 예상 실청구 2,250원 — " + noteOf("billing-pharmacy"));
assert(noteOf("billing-ent") === "예상 실청구 5,040원 · 할인 -560원", "‘560원 할인, 5,040원 청구’ 메모 → 예상 실청구 5,040원 — " + noteOf("billing-ent"));
assert(noteOf("billing-mask") === "예상 실청구 9,000원 · 할인 -1,000원", "‘1,000원 할인 예상’ 메모 → 예상 실청구 9,000원 — " + noteOf("billing-mask"));

// ── 금액은 아직 원금 그대로, 메모에서 정산 문구는 목록에서만 덜어 낸다
assert(rowAmount("billing-homeplus") === "-20,690원", "정산 전에는 금액이 원금(-20,690원)으로 보인다 — " + rowAmount("billing-homeplus"));
assert(
  settleButton("billing-homeplus").textContent.trim() === "☑️ 실청구 정산",
  "정산 버튼 라벨은 '☑️ 실청구 정산' — " + settleButton("billing-homeplus").textContent.trim()
);
const homeplusRow = settleButton("billing-homeplus").closest(".budget-item");
assert(
  !homeplusRow.textContent.includes("[할인예상"),
  "목록 메모에는 [할인예상…] 태그를 다시 보여 주지 않는다"
);
assert(
  homeplusRow.textContent.includes("신한카드 (9,930원 쿠폰할인)"),
  "카드 이름·쿠폰할인 같은 앞부분 메모는 그대로 보인다"
);

// ── ☑️ 정산 → 실청구 금액으로 바뀐다
const beforeTotal = totalExpense();
await click(settleButton("billing-kt"));
assert(confirms[0] === "실청구 금액 4,887원으로 정산할까? (원금 5,430원, 할인 -543원)", "정산 확인 문구에 실청구·원금·할인이 보인다 — " + confirms[0]);
assert(Number(dbRow("billing-kt").amount) === 4887, "DB 금액이 실청구 4,887원으로 바뀐다 — " + dbRow("billing-kt").amount);
assert(
  dbRow("billing-kt").memo === "신한카드 Mr.Life 12/11 · 월납(공과금·통신) 10% 예상 543원[정산완료: 원금 5,430원 | 할인 543원]",
  "메모가 [정산완료: 원금 5,430원 | 할인 543원]으로 바뀌고 앞부분은 남는다 — " + dbRow("billing-kt").memo
);
assert(totalExpense() === beforeTotal - 543, "12월 쓴 금액 합계가 543원 줄어 실청구 기준이 된다");
assert(rowAmount("billing-kt") === "-4,887원", "행 금액도 -4,887원으로 바뀐다 — " + rowAmount("billing-kt"));
assert(
  settleButton("billing-kt").textContent.trim() === "✅ 정산완료",
  "정산 뒤 버튼은 '✅ 정산완료' 배지가 된다 — " + settleButton("billing-kt").textContent.trim()
);
assert(noteOf("billing-kt") === "원금 5,430원 · 할인 -543원", "정산 뒤에는 원금·할인을 안내한다 — " + noteOf("billing-kt"));
assert(
  text().includes((1897090 - (beforeTotal - 543)).toLocaleString("ko-KR") + "원"),
  "남은 예산도 실청구 기준으로 다시 계산된다"
);

// ── ✅ 정산완료를 다시 누르면 원금으로 되돌아온다
await click(settleButton("billing-kt"));
assert(confirms[1] === "원래 결제 금액 5,430원으로 되돌릴까?", "되돌리기 확인 문구 — " + confirms[1]);
assert(Number(dbRow("billing-kt").amount) === 5430, "DB 금액이 원금 5,430원으로 돌아온다 — " + dbRow("billing-kt").amount);
assert(
  dbRow("billing-kt").memo === "신한카드 Mr.Life 12/11 · 월납(공과금·통신) 10% 예상 543원[할인예상: 543원 | 실청구 4,887원]",
  "메모도 [할인예상: 543원 | 실청구 4,887원]으로 돌아온다 — " + dbRow("billing-kt").memo
);
assert(totalExpense() === beforeTotal, "합계도 원래대로 돌아온다");
assert(
  settleButton("billing-kt").textContent.trim() === "☑️ 실청구 정산",
  "버튼도 '☑️ 실청구 정산'으로 돌아온다"
);

// ── 확인 창에서 취소하면 아무것도 바뀌지 않는다
confirmAnswers.push(false);
await click(settleButton("billing-pharmacy"));
assert(Number(dbRow("billing-pharmacy").amount) === 2500, "정산을 취소하면 금액이 그대로다");
assert(dbRow("billing-pharmacy").memo === "신한카드 · [할인예상: 250원 | 실청구 2,250원]", "정산을 취소하면 메모도 그대로다");
confirmAnswers.length = 0;

// ── 표준 태그 건 정산 → 다시 되돌리기 (괄호 안이 아닌 태그)
await click(settleButton("billing-homeplus"));
assert(Number(dbRow("billing-homeplus").amount) === 18621, "표준 태그 건도 실청구 18,621원으로 정산된다");
assert(
  dbRow("billing-homeplus").memo === "신한카드 (9,930원 쿠폰할인) · [정산완료: 원금 20,690원 | 할인 2,069원]",
  "쿠폰할인 메모가 남고 태그만 정산완료로 바뀐다 — " + dbRow("billing-homeplus").memo
);
await click(settleButton("billing-homeplus"));
assert(Number(dbRow("billing-homeplus").amount) === 20690, "되돌리면 원금 20,690원으로 돌아온다");
assert(
  dbRow("billing-homeplus").memo === "신한카드 (9,930원 쿠폰할인) · [할인예상: 2,069원 | 실청구 18,621원]",
  "되돌린 메모가 처음과 같다 — " + dbRow("billing-homeplus").memo
);

// ── 일반 지출은 정산 뒤에도 손대지 않는다
assert(Number(dbRow("plain-cash").amount) === 4000, "일반 지출 금액은 그대로다");

if (!errors.length && !process.exitCode) console.log("\n실청구 정산 원클릭 버튼 테스트 통과");
