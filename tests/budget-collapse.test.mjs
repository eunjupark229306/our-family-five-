// 정가네 가계부 — 지출·수입·들어올 수입 내역을 최근 5개만 보여 주고 '전체 보기 / 접기'로 펼치는지 검증한다.
import { JSDOM } from "jsdom";
import { budget } from "./supabase-stub.js";
import fs from "fs";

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
window.alert = message => alerts.push(String(message));
window.confirm = () => true;
global.alert = window.alert;
global.confirm = window.confirm;

const errors = [];
window.addEventListener("error", event => errors.push(String(event.error || event.message)));
process.on("unhandledRejection", reason => errors.push("unhandledRejection: " + reason));

const tick = (ms = 40) => new Promise(resolve => setTimeout(resolve, ms));
const text = () => window.document.querySelector("#app").textContent.replace(/\s+/g, " ");
const click = async element => {
  element.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await tick(60);
};
const monthButton = month =>
  [...window.document.querySelectorAll("[data-budget-month]")]
    .find(button => Number(button.dataset.budgetMonth) === month);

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

// 12월: 지출 8건, 수입 7건, 들어올 수입 6건 · 9월: 내역 2건(접기 버튼이 없어야 한다)
budget.budget_settings.length = 0;
budget.budget_settings.push({
  family_id: "preview-family",
  budget_year: YEAR,
  monthly_budget: 1897090,
  initial_balance: 0
});

const expenseAmounts = [11000, 12000, 13000, 14000, 15000, 16000, 17000, 18000];
const incomeAmounts = [1000, 2000, 3000, 4000, 5000, 6000, 7000];

budget.budget_transactions.length = 0;
expenseAmounts.forEach((amount, index) => {
  budget.budget_transactions.push({
    id: `t-exp-${index + 1}`,
    family_id: "preview-family",
    type: "expense",
    category: "식비·생필품",
    title: `지출항목${index + 1}`,
    amount,
    transaction_date: date(12, index + 1),
    is_received: true
  });
});
incomeAmounts.forEach((amount, index) => {
  budget.budget_transactions.push({
    id: `t-inc-${index + 1}`,
    family_id: "preview-family",
    type: "income",
    category: "앱테크",
    title: `수입항목${index + 1}`,
    amount,
    transaction_date: date(12, index + 1),
    is_received: true
  });
});
for (let index = 0; index < 6; index += 1) {
  const day = 20 + index;
  budget.budget_transactions.push({
    id: `t-pend-${index + 1}`,
    family_id: "preview-family",
    type: "income",
    category: "수당",
    title: `예정수입${index + 1}`,
    amount: 100000 + index * 1000,
    transaction_date: date(12, day),
    expected_date: date(12, day),
    is_received: false
  });
}
["9월지출1", "9월지출2"].forEach((title, index) => {
  budget.budget_transactions.push({
    id: `t-sep-${index + 1}`,
    family_id: "preview-family",
    type: "expense",
    category: "기타",
    title,
    amount: 5000,
    transaction_date: date(9, index + 1),
    is_received: true
  });
});

await import("./app.bundle.js");
await tick(20);

const preview = window.__famPreview;
preview.setSession();
await preview.openSectionByName("가계부");
await tick(80);

const listEl = key => window.document.querySelector(`[data-budget-list="${key}"]`);
const moreButton = key => window.document.querySelector(`[data-budget-more="${key}"]`);
const extraEl = key => {
  const list = listEl(key);
  return list && list.querySelector("[data-budget-extra]");
};
const rowCount = key => (listEl(key) ? listEl(key).querySelectorAll(".budget-item").length : 0);
const visibleRows = key =>
  [...(listEl(key)?.querySelectorAll(".budget-item") || [])]
    .filter(item => !item.closest("[data-budget-extra][hidden]"));

assert(!errors.length, "오류 없이 가계부가 열린다" + (errors.length ? " — " + errors.join(" / ") : ""));

// ── 지출 내역
assert(!!listEl("expense"), "지출 내역이 목록 묶음으로 그려진다");
assert(moreButton("expense"), "지출이 6건 이상이면 '전체 보기' 버튼이 생긴다");
assert(
  moreButton("expense")?.textContent.includes("전체 보기 (8건) ▾"),
  "'전체 보기' 버튼에 전체 건수가 보인다 — " + (moreButton("expense")?.textContent || "")
);
assert(rowCount("expense") === 8, "지출 8건이 모두 그려져 있다(접힌 상태에서는 뒤 3건이 숨음)");
assert(extraEl("expense") && extraEl("expense").hidden === true, "처음에는 6번째부터 숨겨져 최근 5건만 보인다");
assert(visibleRows("expense").length === 5, "접힌 상태에서 보이는 지출은 5건이다");
assert(!visibleRows("expense").some(item => item.textContent.includes("지출항목3")), "접힌 상태에서는 날짜가 가장 이른 지출(지출항목3)이 보이지 않는다");
assert(visibleRows("expense")[0].textContent.includes("지출항목8"), "최신순으로 가장 최근(12-08) 지출부터 보여 준다");
assert(visibleRows("expense").slice(-1)[0].textContent.includes("지출항목4"), "접힌 상태의 마지막 줄은 5번째로 최근인 지출(지출항목4)이다");

// 합계·건수는 접혀 있어도 전체 기준
const page = text();
const totalExpense = expenseAmounts.reduce((sum, amount) => sum + amount, 0);
assert(
  page.includes(`${totalExpense.toLocaleString("ko-KR")}원`),
  "접힌 상태에서도 12월 쓴 금액은 8건 전체 합계(" + totalExpense.toLocaleString("ko-KR") + "원)다"
);
assert(
  page.includes(`8건 · ${totalExpense.toLocaleString("ko-KR")}원`),
  "지출 내역 머리에 전체 건수·합계가 보인다"
);
assert(
  page.includes((1897090 - totalExpense).toLocaleString("ko-KR") + "원"),
  "남은 예산도 전체 지출 기준으로 계산된다"
);

// 펼치기
await click(moreButton("expense"));
assert(extraEl("expense").hidden === false, "'전체 보기'를 누르면 나머지 지출이 펼쳐진다");
assert(visibleRows("expense").length === 8, "펼치면 지출 8건이 모두 보인다");
assert(
  visibleRows("expense").some(item => item.textContent.includes("지출항목8")),
  "펼치면 마지막 지출까지 보인다"
);
assert(
  moreButton("expense")?.textContent.includes("접기 (최근 5개만 보기) ▴"),
  "펼친 상태의 버튼은 '접기 (최근 5개만 보기) ▴'다 — " + (moreButton("expense")?.textContent || "")
);
assert(moreButton("expense")?.getAttribute("aria-expanded") === "true", "펼친 상태가 aria-expanded로도 표시된다");
assert(text().includes(`${totalExpense.toLocaleString("ko-KR")}원`), "펼쳐도 합계는 그대로다");

// 다시 접기
await click(moreButton("expense"));
assert(extraEl("expense").hidden === true, "'접기'를 누르면 다시 5건만 보인다");
assert(visibleRows("expense").length === 5, "접으면 보이는 지출이 5건으로 돌아온다");
assert(
  moreButton("expense")?.textContent.includes("전체 보기 (8건) ▾"),
  "접은 뒤 버튼도 '전체 보기 (8건) ▾'로 돌아온다"
);

// ── 수입 내역
const totalIncome = incomeAmounts.reduce((sum, amount) => sum + amount, 0);
assert(moreButton("income"), "수입이 6건 이상이면 수입 내역에도 '전체 보기' 버튼이 생긴다");
assert(
  moreButton("income")?.textContent.includes("전체 보기 (7건) ▾"),
  "수입 '전체 보기' 버튼에 7건이 보인다"
);
assert(extraEl("income") && extraEl("income").hidden === true, "수입도 처음에는 5건만 보인다");
assert(visibleRows("income").length === 5, "접힌 상태에서 보이는 수입은 5건이다");
assert(
  text().includes(`7건 · +${totalIncome.toLocaleString("ko-KR")}원`),
  "접힌 상태에서도 수입 건수·합계는 7건 전체 기준이다"
);
await click(moreButton("income"));
assert(visibleRows("income").length === 7, "'전체 보기'를 누르면 수입 7건이 모두 보인다");
assert(
  visibleRows("income").some(item => item.textContent.includes("수입항목7")),
  "펼치면 마지막 수입까지 보인다"
);
await click(moreButton("income"));
assert(visibleRows("income").length === 5, "수입도 '접기'로 5건으로 돌아온다");

// ── 들어올 수입
assert(moreButton("pending"), "들어올 수입이 6건이면 같은 기준으로 '전체 보기' 버튼이 생긴다");
assert(
  moreButton("pending")?.textContent.includes("전체 보기 (6건) ▾"),
  "들어올 수입 '전체 보기' 버튼에 6건이 보인다"
);
assert(visibleRows("pending").length === 5, "들어올 수입도 처음에는 5건만 보인다");
await click(moreButton("pending"));
assert(visibleRows("pending").length === 6, "'전체 보기'를 누르면 들어올 수입 6건이 모두 보인다");
await click(moreButton("pending"));
assert(visibleRows("pending").length === 5, "들어올 수입도 '접기'로 5건으로 돌아온다");

// ── 펼친 채로 수정해도 펼친 상태가 유지되고, 수정한 값이 반영된다
await click(moreButton("expense"));
const seventh = [...listEl("expense").querySelectorAll(".budget-item")]
  .find(item => item.textContent.includes("지출항목7"));
assert(!!seventh, "펼친 목록에 7번째 지출이 있다");
const pencil = seventh.querySelector("[data-edit-expense]");
assert(!!pencil, "접혀 있던 7번째 지출에도 연필(수정) 버튼이 있다");
await click(pencil);
assert(window.document.querySelector("#expenseTitle")?.value === "지출항목7", "7번째 지출을 누르면 수정 폼에 그 내역이 채워진다");
window.document.querySelector("#expenseTitle").value = "지출항목7 고침";
window.document.querySelector("#expenseForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
await tick(120);
assert(visibleRows("expense").length === 8, "수정해 화면을 다시 그려도 펼친 상태가 유지된다");
assert(
  [...listEl("expense").querySelectorAll(".budget-item")].some(item => item.textContent.includes("지출항목7 고침")),
  "수정한 내역이 목록에 반영된다"
);
assert(
  text().includes(`${totalExpense.toLocaleString("ko-KR")}원`),
  "이름만 고친 뒤에도 12월 쓴 금액 합계는 그대로다"
);

// ── 내역이 5건 이하인 달에는 버튼이 없다
await click(monthButton(9));
assert(!moreButton("expense"), "9월(지출 2건)에는 '전체 보기' 버튼이 없다");
assert(visibleRows("expense").length === 2, "9월 지출 2건이 그대로 보인다");
assert(!moreButton("income"), "9월에는 수입 '전체 보기' 버튼도 없다");

// 달을 바꾸면 펼침이 접힌 상태로 돌아간다
await click(monthButton(12));
assert(extraEl("expense") && extraEl("expense").hidden === true, "12월로 돌아오면 지출 목록은 다시 5건만 보인다");
assert(
  moreButton("expense")?.textContent.includes("전체 보기 (8건) ▾"),
  "12월로 돌아오면 버튼도 '전체 보기 (8건) ▾'다"
);

// 숨김 규칙이 실제로 display:none 인지 (hidden 속성이 CSS에 눌리지 않도록)
const css = fs.readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
assert(
  /\.budget-list-extra\[hidden\]\s*\{\s*display:\s*none;?\s*\}/.test(css),
  "숨긴 목록은 CSS에서도 display:none 으로 확실히 가려진다"
);

if (!errors.length && !process.exitCode) console.log("\n지출·수입 내역 5개 접기 테스트 통과");
