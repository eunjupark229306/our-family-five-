// 정가네 가계부 — 지출·수입 내역 카드가 처음엔 접혀 있고, 헤더를 누르면 전체 내역이 펼쳐지는지 검증한다.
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
  await tick(80);
};
const monthButton = month =>
  [...window.document.querySelectorAll("[data-budget-month]")]
    .find(button => Number(button.dataset.budgetMonth) === month);
const toggle = key => window.document.querySelector(`[data-budget-sec-toggle="${key}"]`);
const body = key => window.document.querySelector(`#budgetSecBody-${key}`);
const arrow = key => toggle(key) && toggle(key).querySelector(".budget-sec-arrow");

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

const expenseAmounts = [11000, 12000, 13000, 14000, 15000, 16000, 17000, 18000];
const incomeAmounts = [1000, 2000, 3000, 4000, 5000, 6000, 7000];
budget.budget_transactions.length = 0;
expenseAmounts.forEach((amount, index) => {
  budget.budget_transactions.push({
    id: `t-exp-${index + 1}`, family_id: "preview-family", type: "expense",
    category: "식비·생필품", title: `지출항목${index + 1}`, amount,
    transaction_date: date(12, index + 1), is_received: true
  });
});
incomeAmounts.forEach((amount, index) => {
  budget.budget_transactions.push({
    id: `t-inc-${index + 1}`, family_id: "preview-family", type: "income",
    category: "앱테크", title: `수입항목${index + 1}`, amount,
    transaction_date: date(12, index + 1), is_received: true
  });
});
["9월지출1", "9월지출2"].forEach((title, index) => {
  budget.budget_transactions.push({
    id: `t-sep-${index + 1}`, family_id: "preview-family", type: "expense",
    category: "기타", title, amount: 5000, transaction_date: date(9, index + 1), is_received: true
  });
});

await import("./app.bundle.js");
await tick(20);

const preview = window.__famPreview;
preview.setSession();
await preview.openSectionByName("가계부");
await tick(100);

assert(!errors.length, "오류 없이 가계부가 열린다" + (errors.length ? " — " + errors.join(" / ") : ""));

const totalExpense = expenseAmounts.reduce((sum, amount) => sum + amount, 0);
const totalIncome = incomeAmounts.reduce((sum, amount) => sum + amount, 0);

// ── 기본은 접힘
assert(!!toggle("expense") && !!body("expense"), "지출 내역 카드에 토글 헤더와 본문이 있다");
assert(body("expense").hidden === true, "지출 내역은 처음에 접혀 있다");
assert(toggle("expense").getAttribute("aria-expanded") === "false", "지출 토글의 aria-expanded가 false다");
assert(arrow("expense").textContent === "▸", "접힌 지출의 화살표는 ▸다");
assert(toggle("expense").textContent.includes("12월 지출 내역"), "헤더에 '12월 지출 내역' 제목이 보인다");
assert(toggle("expense").textContent.includes(`8건 · ${totalExpense.toLocaleString("ko-KR")}원`), "헤더에 건수·합계가 보인다 — " + toggle("expense").textContent);
assert(body("expense").querySelectorAll(".budget-item").length === 8, "접혀 있어도 지출 8건이 모두 그려져 있다");

assert(body("income").hidden === true, "수입 내역도 처음에 접혀 있다");
assert(toggle("income").textContent.includes(`7건 · +${totalIncome.toLocaleString("ko-KR")}원`), "수입 헤더에 건수·합계가 보인다");
assert(!!window.document.querySelector("#incomeHistory [data-income-add]"), "'+ 수익 추가' 버튼이 수입 카드에 남아 있다");

// ── 헤더를 누르면 펼쳐지고 다시 누르면 접힌다
await click(toggle("expense"));
assert(body("expense").hidden === false, "지출 헤더를 누르면 전체 내역이 펼쳐진다");
assert(toggle("expense").getAttribute("aria-expanded") === "true", "펼친 뒤 aria-expanded가 true다");
assert(arrow("expense").textContent === "▾", "펼친 지출의 화살표는 ▾다");
assert([...body("expense").querySelectorAll(".budget-item")].some(item => item.textContent.includes("지출항목1")), "가장 이른 지출까지 모두 보인다");

await click(toggle("income"));
assert(body("income").hidden === false, "수입 헤더를 누르면 수입 내역이 펼쳐진다");
assert([...body("income").querySelectorAll(".budget-item")].some(item => item.textContent.includes("수입항목7")), "수입 7건이 모두 보인다");

await click(toggle("expense"));
assert(body("expense").hidden === true, "다시 누르면 지출이 접힌다");
assert(arrow("expense").textContent === "▸", "다시 접으면 화살표가 ▸로 돌아온다");

// ── 펼친 채로 수정해도 펼친 상태가 유지되고 값이 반영된다
await click(toggle("expense"));
const seventh = [...body("expense").querySelectorAll(".budget-item")]
  .find(item => item.textContent.includes("지출항목7"));
assert(!!seventh, "펼친 목록에 지출항목7이 있다");
const pencil = seventh.querySelector("[data-edit-expense]");
assert(!!pencil, "수정(✏️) 버튼이 그대로 있다");
await click(pencil);
assert(window.document.querySelector("#expenseTitle")?.value === "지출항목7", "연필을 누르면 수정 폼에 그 내역이 채워진다");
window.document.querySelector("#expenseTitle").value = "지출항목7 고침";
window.document.querySelector("#expenseForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
await tick(120);
assert(body("expense").hidden === false, "수정해 화면을 다시 그려도 펼친 상태가 유지된다");
assert([...body("expense").querySelectorAll(".budget-item")].some(item => item.textContent.includes("지출항목7 고침")), "수정한 내역이 목록에 반영된다");
assert(text().includes(`${totalExpense.toLocaleString("ko-KR")}원`), "이름만 고친 뒤에도 12월 쓴 금액 합계는 그대로다");

// ── 달을 바꾸면 다시 접힌다
await click(monthButton(9));
assert(body("expense").hidden === true, "9월로 옮기면 지출 내역이 다시 접힌다");
assert(body("expense").querySelectorAll(".budget-item").length === 2, "9월 지출 2건이 그려져 있다");
await click(monthButton(12));
assert(body("expense").hidden === true && body("income").hidden === true, "12월로 돌아와도 지출·수입 모두 접힌 상태다");

// ── 숨김 규칙이 CSS에서도 display:none 인지
const css = fs.readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
assert(/\.budget-sec-body\[hidden\]\s*\{\s*display:\s*none;?\s*\}/.test(css), "숨긴 본문은 CSS에서도 display:none 으로 확실히 가려진다");

if (!errors.length && !process.exitCode) console.log("\n지출·수입 내역 기본 접힘 테스트 통과");
