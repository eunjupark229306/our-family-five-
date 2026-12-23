// 정가네 가계부 — 월간 달력(수입 빨강·지출 파랑)·날짜 탭 상세·필터·월 이동 jsdom 검증.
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
window.alert = () => {};
window.confirm = () => true;
global.alert = window.alert;
global.confirm = window.confirm;

const errors = [];
window.addEventListener("error", event => errors.push(String(event.error || event.message)));
process.on("unhandledRejection", reason => errors.push("unhandledRejection: " + reason));

const tick = (ms = 40) => new Promise(resolve => setTimeout(resolve, ms));
const doc = window.document;
const text = () => doc.querySelector("#app").textContent.replace(/\s+/g, " ");
const click = async element => {
  element.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await tick(120);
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
const now = new Date();
const TODAY_KEY = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

budget.budget_settings.length = 0;
budget.budget_settings.push({ family_id: "preview-family", budget_year: YEAR, monthly_budget: 1897090, initial_balance: 0 });

budget.budget_transactions.length = 0;
budget.budget_transactions.push(
  { id: "t-e1", family_id: "preview-family", type: "expense", category: "식비·생필품", title: "장보기 큰지출", amount: 15000, transaction_date: date(12, 1), is_received: true, created_at: "2026-12-01T01:00:00Z" },
  { id: "t-e2", family_id: "preview-family", type: "expense", category: "식비·생필품", title: "커피", amount: 5000, transaction_date: date(12, 1), is_received: true, created_at: "2026-12-01T02:00:00Z" },
  { id: "t-e3", family_id: "preview-family", type: "expense", category: "기타", title: "주차비", amount: 2500, transaction_date: date(12, 2), is_received: true, created_at: "2026-12-02T01:00:00Z" },
  { id: "t-i1", family_id: "preview-family", type: "income", category: "앱테크", title: "앱테크 정산", amount: 20000, transaction_date: date(12, 1), is_received: true, created_at: "2026-12-01T03:00:00Z" },
  { id: "t-i2", family_id: "preview-family", type: "income", category: "기프티콘 판매", title: "기프티콘 판매", amount: 5000, transaction_date: date(12, 3), is_received: true, created_at: "2026-12-03T01:00:00Z" },
  { id: "t-pend", family_id: "preview-family", type: "income", category: "수당", title: "아동수당", amount: 100000, transaction_date: date(12, 25), expected_date: date(12, 25), is_received: false }
);

await import("./app.bundle.js");
await tick(20);
const preview = window.__famPreview;
preview.setSession();
await preview.openSectionByName("가계부");
await tick(120);

assert(!errors.length, "오류 없이 가계부가 열린다" + (errors.length ? " — " + errors.join(" / ") : ""));

// ── 달력 위치: 연도 합계 카드 아래, 지출 내역 카드 위
const yearCard = doc.querySelector(".budget-year");
const calendar = doc.querySelector("#budgetCalendar");
const expenseSec = doc.querySelector("[data-budget-sec-toggle='expense']").closest("section");
assert(!!calendar, "월간 가계부 달력 카드가 있다");
const after = (a, b) => !!(a.compareDocumentPosition(b) & window.Node.DOCUMENT_POSITION_FOLLOWING);
assert(after(yearCard, calendar), "달력은 올해 총 지출/총 수입 카드 아래에 있다");
assert(after(calendar, expenseSec), "달력은 지출 내역 카드 위에 있다");

// ── 날짜 칸: 7열 · 일~토 · 날짜별 수입(빨강)/지출(파랑) 금액
const wds = [...calendar.querySelectorAll(".bcal-wd")].map(el => el.textContent);
assert(wds.join(",") === "일,월,화,수,목,금,토", "요일 머리가 일~토 7열이다");
assert(calendar.querySelectorAll(".bcal-day:not(.empty)").length === 31, "12월 날짜 칸이 31개다");
const cell1 = calendar.querySelector(`[data-budget-day="${date(12, 1)}"]`);
assert(!!cell1, "12월 1일 칸이 있다");
const in1 = cell1.querySelector(".bcal-amt.in");
const out1 = cell1.querySelector(".bcal-amt.out");
assert(!!in1 && in1.textContent === "+2만", "1일 수입 칸은 '+2만'으로 짧게 표시한다 — " + (in1 && in1.textContent));
assert(!!out1 && out1.textContent === "-2만", "1일 지출 칸은 '-2만'으로 짧게 표시한다 — " + (out1 && out1.textContent));
const cell2 = calendar.querySelector(`[data-budget-day="${date(12, 2)}"]`);
assert(cell2.querySelector(".bcal-amt.out").textContent === "-2,500", "1만 미만 지출은 '-2,500'처럼 그대로 표시한다");
assert(!cell2.querySelector(".bcal-amt.in"), "수입이 없는 날은 수입 금액을 그리지 않는다");
const cell3 = calendar.querySelector(`[data-budget-day="${date(12, 3)}"]`);
assert(cell3.querySelector(".bcal-amt.in").textContent === "+5,000", "1만 미만 수입은 '+5,000'처럼 그대로 표시한다");
const cell25 = calendar.querySelector(`[data-budget-day="${date(12, 25)}"]`);
assert(!cell25.querySelector(".bcal-amt.in"), "입금 전 예정 수입은 달력 수입에 넣지 않는다");

const css = await (await import("node:fs/promises")).readFile(new URL("../src/style.css", import.meta.url), "utf8");
assert(/--cal-in:\s*#dc2626/.test(css) && /--cal-out:\s*#1d4ed8/.test(css), "수입 빨강(#dc2626)·지출 파랑(#1d4ed8) 색이 CSS에 있다");
assert(/\.bcal-amt\.in\s*\{\s*color:\s*var\(--cal-in\)/.test(css) && /\.bcal-amt\.out\s*\{\s*color:\s*var\(--cal-out\)/.test(css), "달력 금액에 빨강(수입)/파랑(지출) 색이 적용된다");
assert(/\.bcal-badge\.in\s*\{\s*background:\s*#fff5f5;\s*color:\s*var\(--cal-in\)/.test(css) && /\.bcal-badge\.out\s*\{\s*background:\s*#e4ecfd;\s*color:\s*var\(--cal-out\)/.test(css), "수입 배지는 빨강 계열, 지출 배지는 파랑 계열 색조다");
assert(/\.bcal-day\.on\s*\{\s*background:\s*#fff5f5;\s*border-color:\s*var\(--cal-in\)/.test(css), "선택한 날짜 칸도 빨강 계열 색조로 강조된다");

if (TODAY_KEY.slice(0, 7) === date(12, 1).slice(0, 7)) {
  const todayCell = calendar.querySelector(`[data-budget-day="${TODAY_KEY}"]`);
  assert(!!todayCell && todayCell.classList.contains("is-today"), "오늘 날짜 칸에 is-today 강조가 붙는다");
}

// ── 날짜 탭: 수입·지출 합계와 개별 내역이 달력 바로 아래 펼쳐진다
await click(cell1);
const panel = doc.querySelector(".budget-day-panel");
assert(!!panel, "12월 1일을 누르면 달력 아래에 상세 패널이 펼쳐진다");
const calNow = doc.querySelector("#budgetCalendar");
assert(panel.previousElementSibling === calNow.querySelector(".bcal-grid"), "패널은 달력 바로 아래(지출 내역 카드 위)에 붙는다");
assert(panel.textContent.includes("12월 1일 (화)"), "패널 머리에 날짜와 요일이 보인다");
assert(panel.querySelector(".budget-day-sum").textContent.replace(/\s+/g, " ").includes("수입 +20,000원"), "그날 수입 합계가 보인다");
assert(panel.querySelector(".budget-day-sum").textContent.replace(/\s+/g, " ").includes("지출 -20,000원"), "그날 지출 합계가 보인다");
assert(panel.querySelectorAll(".budget-item").length === 3, "그날의 개별 내역 3건이 보인다");
assert(panel.querySelectorAll(".bcal-badge.in").length === 1, "수입 내역에 빨강 '수입' 배지가 붙는다");
assert(panel.querySelectorAll(".bcal-badge.out").length === 2, "지출 내역에 파랑 '지출' 배지가 붙는다");
assert(panel.querySelectorAll("[data-edit-expense]").length === 2 && panel.querySelectorAll("[data-delete-expense]").length === 2, "지출 수정·삭제 버튼이 그대로 동작하도록 붙어 있다");
assert(panel.querySelectorAll("[data-edit-income]").length === 1, "수입 수정 버튼도 붙어 있다");
assert(doc.querySelector(`[data-budget-day="${date(12, 1)}"]`).classList.contains("on"), "선택한 날짜 칸이 on 스타일로 강조된다");
assert(doc.querySelector(`[data-budget-day="${date(12, 1)}"]`).getAttribute("aria-pressed") === "true", "선택한 날짜의 aria-pressed가 true다");

// 수정 버튼: 그 날짜 내역으로 수정 폼이 채워진다
await click(panel.querySelector("[data-edit-expense]"));
assert(doc.querySelector("#expenseTitle")?.value === "커피", "패널의 연필을 누르면 수정 폼에 그 내역이 채워진다");
doc.querySelector("#expenseTitle").value = "커피 수정";
doc.querySelector("#expenseForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
await tick(140);
assert(!!doc.querySelector(".budget-day-panel"), "수정해 다시 그려도 선택한 날짜 패널이 열려 있다");
assert(doc.querySelector(".budget-day-panel").textContent.includes("커피 수정"), "수정한 내역이 패널에 반영된다");

// 다시 누르면 닫힌다
await click(doc.querySelector(`[data-budget-day="${date(12, 1)}"]`));
assert(!doc.querySelector(".budget-day-panel"), "같은 날짜를 다시 누르면 패널이 닫힌다");

// 다시 열고 닫기 버튼으로 닫기
await click(doc.querySelector(`[data-budget-day="${date(12, 1)}"]`));
assert(!!doc.querySelector(".budget-day-panel"), "다시 누르면 패널이 열린다");
await click(doc.querySelector("[data-budget-day-close]"));
assert(!doc.querySelector(".budget-day-panel"), "'닫기'를 누르면 패널이 닫힌다");

// ── 수입/지출 필터
await click(doc.querySelector('[data-budget-filter="income"]'));
assert(doc.querySelectorAll("#budgetCalendar .bcal-amt.out").length === 0, "수입 필터에서는 지출 금액이 사라진다");
assert(doc.querySelectorAll("#budgetCalendar .bcal-amt.in").length === 2, "수입 필터에서는 수입이 있는 날(1일·3일)만 금액이 보인다");
await click(doc.querySelector('[data-budget-filter="expense"]'));
assert(doc.querySelectorAll("#budgetCalendar .bcal-amt.in").length === 0, "지출 필터에서는 수입 금액이 사라진다");
assert(doc.querySelectorAll("#budgetCalendar .bcal-amt.out").length === 2, "지출 필터에서는 지출이 있는 날(1일·2일)만 금액이 보인다");
await click(doc.querySelector('[data-budget-filter="all"]'));
assert(doc.querySelectorAll("#budgetCalendar .bcal-amt.in").length === 2 && doc.querySelectorAll("#budgetCalendar .bcal-amt.out").length === 2, "전체 필터에서는 수입·지출이 모두 보인다");

// ── 월 이동
await click(doc.querySelector('[data-budget-shift="-1"]'));
assert(doc.querySelector(".bcal-title b").textContent.includes("11월"), "이전 달 화살표를 누르면 11월 달력으로 간다");
assert(doc.querySelectorAll("#budgetCalendar .bcal-day:not(.empty)").length === 30, "11월은 30일 칸이다");
await click(doc.querySelector('[data-budget-shift="1"]'));
assert(doc.querySelector(".bcal-title b").textContent.includes("12월"), "다음 달 화살표를 누르면 12월로 돌아온다");
const monthChip = [...doc.querySelectorAll("[data-budget-month]")].find(button => Number(button.dataset.budgetMonth) === 9);
await click(monthChip);
assert(doc.querySelector(".bcal-title b").textContent.includes("9월"), "9월 버튼을 누르면 달력도 9월로 따라간다");

if (!errors.length && !process.exitCode) console.log("\n가계부 달력 테스트 통과");
