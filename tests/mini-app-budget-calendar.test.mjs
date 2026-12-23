// 정가네 피클 미니앱 '돈관리 > 가계부' 달력 개편 검증
// - 월간 달력(수입 빨강·지출 파랑) · 날짜 탭 상세 · 필터 · 월 이동
// - 지출·수입 내역 카드 기본 접힘과 헤더 토글
import { existsSync, readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const candidates = ["../../mini-apps/jeonggane/index.html", "../../../mini-apps/jeonggane/index.html"];
const PAGE = candidates.find(path => existsSync(path));
if (!PAGE) {
  console.log("미니앱 페이지가 없어 건너뜁니다: " + candidates[0]);
  process.exit(0);
}
const html = readFileSync(PAGE, "utf8");

const today = new Date();
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const YEAR = today.getFullYear();
const MONTH = today.getMonth() + 1;
const MONTH_KEY = `${YEAR}-${pad(MONTH)}`;
const TODAY_KEY = iso(today);
const lastDayOfMonth = new Date(YEAR, MONTH, 0).getDate();
const dayKey = d => `${MONTH_KEY}-${pad(d)}`;
const prevMonthDate = new Date(YEAR, MONTH - 2, 1);

const useToday = today.getDate() !== 1 && today.getDate() !== 2;
const rows = [
  { id: "e1", type: "expense", category: "식비·생필품", title: "장보기 큰지출", amount: 15000, transaction_date: dayKey(1), is_received: true, created_at: "2026-12-01T01:00:00Z" },
  { id: "e2", type: "expense", category: "식비·생필품", title: "커피", amount: 5000, transaction_date: dayKey(1), is_received: true, created_at: "2026-12-01T02:00:00Z" },
  { id: "e3", type: "expense", category: "기타", title: "주차비", amount: 2500, transaction_date: dayKey(2), is_received: true, created_at: "2026-12-02T01:00:00Z" },
  { id: "i1", type: "income", category: "앱테크", title: "앱테크 정산", amount: 20000, transaction_date: dayKey(1), is_received: true, created_at: "2026-12-01T03:00:00Z" },
  { id: "i2", type: "income", category: "기프티콘 판매", title: "기프티콘 판매", amount: 5000, transaction_date: dayKey(2), is_received: true, created_at: "2026-12-02T02:00:00Z" }
];
if (useToday) {
  rows.push({ id: "e4", type: "expense", category: "관리비·가스", title: "아파트 관리비", amount: 188000, transaction_date: TODAY_KEY, is_received: true, created_at: "2026-12-23T01:00:00Z" });
  rows.push({ id: "i3", type: "income", category: "앱테크", title: "네이버페이 수익", amount: 36000, transaction_date: TODAY_KEY, is_received: true, created_at: "2026-12-23T02:00:00Z" });
}
const budgetBody = {
  ok: true, ready: true,
  settings: { monthly_budget: 1897090 },
  transactions: rows
};
const expCount = rows.filter(row => row.type === "expense").length;
const incCount = rows.filter(row => row.type === "income").length;
const expDays = new Set(rows.filter(row => row.type === "expense").map(row => row.transaction_date)).size;
const incDays = new Set(rows.filter(row => row.type === "income").map(row => row.transaction_date)).size;

const initialData = {
  ok: true, month: MONTH_KEY, today: TODAY_KEY,
  memo: { memos: [] }, coupons: { coupons: [], key: "coupons-v1" },
  shopping: { shopping: [], fridge: [], freezer: [], events: [] },
  cards: { cards: [], memberships: [] }, deals: { records: [] },
  house: { tasks: [] }, kids: { items: [] },
  meal: { month: MONTH_KEY, family: { today: {} }, institutions: [] },
  settings: { institutions: [], children: [] }
};

const dom = new JSDOM(html, {
  url: "https://mini.test/", runScripts: "dangerously", pretendToBeVisual: true,
  beforeParse(window) {
    window.initialData = JSON.parse(JSON.stringify(initialData));
    window.scrollTo = () => {};
    window.fetch = async path => {
      let payload = { ok: true };
      if (path === "api/load") payload = JSON.parse(JSON.stringify(initialData));
      if (path === "api/budget") payload = JSON.parse(JSON.stringify(budgetBody));
      return { ok: true, text: async () => JSON.stringify(payload) };
    };
  }
});
const { window } = dom;
const document = window.document;

let failures = 0;
const assert = (condition, label) => {
  if (condition) console.log("✓ " + label);
  else { console.error("✗ " + label); failures++; }
};
const text = () => document.querySelector("#view").textContent.replace(/\s+/g, " ");
const tick = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms));
const click = async el => {
  if (!el) { console.error("✗ 요소 없음"); failures++; return; }
  el.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await tick(40);
};

await tick(60);
await click(document.querySelector('#tabbar button[data-tab="money"]'));
await tick(120);

assert(document.querySelector("#budgetCalendar") !== null, "가계부 달력 카드가 있다");
assert([...document.querySelectorAll(".bcal-wd")].map(el => el.textContent).join(",") === "일,월,화,수,목,금,토", "요일 머리가 일~토 7열");
assert(document.querySelectorAll(".bcal-day:not(.empty)").length === lastDayOfMonth, "이번 달 날짜 칸: " + lastDayOfMonth);
assert(text().includes(`${YEAR}년 ${MONTH}월`), "달력 제목에 연·월이 보인다");

// 카드 순서: 연도 합계 → 달력 → 지출 내역 → 수입 내역
const stack = [...document.querySelector("#view .stack").children].filter(el => el.tagName === "SECTION");
const calIndex = stack.findIndex(el => el.id === "budgetCalendar");
const yearIndex = stack.findIndex(el => el.querySelector(".budget-year"));
const expenseIndex = stack.findIndex(el => el.id === "budgetSec-expense");
const incomeIndex = stack.findIndex(el => el.id === "budgetSec-income");
assert(yearIndex >= 0 && calIndex === yearIndex + 1, "달력은 올해 총 지출/총 수입 카드 바로 아래에 있다");
assert(expenseIndex === calIndex + 1, "달력 바로 아래가 지출 내역 카드다");
assert(incomeIndex === expenseIndex + 1, "지출 내역 다음이 수입 내역 카드다");

// 날짜 칸 금액
const cell1 = document.querySelector(`.bcal-day[data-date="${dayKey(1)}"]`);
assert(cell1.querySelector(".bcal-amt.in")?.textContent === "+2만", "1일 수입 '+2만'");
assert(cell1.querySelector(".bcal-amt.out")?.textContent === "-2만", "1일 지출 '-2만'");
const cell2 = document.querySelector(`.bcal-day[data-date="${dayKey(2)}"]`);
assert(cell2.querySelector(".bcal-amt.in")?.textContent === "+5,000", "2일 수입 '+5,000'");
assert(cell2.querySelector(".bcal-amt.out")?.textContent === "-2,500", "2일 지출 '-2,500'");
if (useToday) {
  const todayCell = document.querySelector(`.bcal-day[data-date="${TODAY_KEY}"]`);
  assert(todayCell.classList.contains("is-today"), "오늘 날짜 칸 is-today 강조");
  assert(todayCell.querySelector(".bcal-amt.in")?.textContent === "+3.6만", "오늘 수입 '+3.6만'");
  assert(todayCell.querySelector(".bcal-amt.out")?.textContent === "-18.8만", "오늘 지출 '-18.8만'");
}

// 색 규칙: 수입 = 빨강 · 지출 = 파랑 (2026-12-23 색 맞바꿈)
assert(/--cal-in:\s*#dc2626/.test(html) && /--cal-out:\s*#1d4ed8/.test(html), "수입 빨강(#dc2626)·지출 파랑(#1d4ed8) 변수가 맞바뀌어 있다");
assert(/\.bcal-badge\.in\{background:#fff5f5;color:var\(--cal-in\)\}/.test(html) && /\.bcal-badge\.out\{background:#e4ecfd;color:var\(--cal-out\)\}/.test(html), "수입 배지는 빨강 계열, 지출 배지는 파랑 계열이다");
assert(/\.bcal-day\.on\{background:#fff5f5;border-color:var\(--cal-in\)/.test(html), "선택한 날짜 칸도 빨강 계열 색조로 강조된다");

// 내역 카드 기본 접힘
const expBody = document.querySelector("#budgetSecBody-expense");
const incBody = document.querySelector("#budgetSecBody-income");
assert(expBody && expBody.hidden === true, "지출 내역은 처음에 접혀 있다");
assert(incBody && incBody.hidden === true, "수입 내역은 처음에 접혀 있다");
const expToggle = document.querySelector("[data-act='budget-more'][data-key='expense']");
assert(expToggle.getAttribute("aria-expanded") === "false", "지출 토글 aria-expanded=false");
assert(expToggle.querySelector(".budget-sec-arrow").textContent === "▸", "접힌 지출 화살표 ▸");
assert(document.querySelector("#budgetSec-expense .count").textContent.includes(`${expCount}건`), "지출 헤더에 건수·합계");
assert(document.querySelector("#budgetSec-income .count").textContent.includes(`${incCount}건`), "수입 헤더에 건수·합계");
assert(expBody.querySelectorAll(".item").length === expCount, `접혀 있어도 지출 ${expCount}건이 모두 그려져 있다`);

// 날짜 탭 → 상세 패널
await click(cell1);
let panel = document.querySelector(".bcal-panel");
assert(!!panel, "날짜를 누르면 상세 패널이 열린다");
assert(panel.previousElementSibling === document.querySelector(".bcal-grid"), "패널은 달력 바로 아래 붙는다");
assert(panel.textContent.includes(`${MONTH}월 1일`), "패널 머리에 날짜");
assert(panel.querySelector(".bcal-panel-sum").textContent.includes("수입 +20,000원"), "그날 수입 합계");
assert(panel.querySelector(".bcal-panel-sum").textContent.includes("지출 -20,000원"), "그날 지출 합계");
assert(panel.querySelectorAll(".item").length === 3, "그날 내역 3건");
assert(panel.querySelectorAll(".bcal-badge.in").length === 1 && panel.querySelectorAll(".bcal-badge.out").length === 2, "수입 빨강·지출 파랑 배지");
assert(panel.querySelectorAll("[data-act='budget-edit']").length === 3 && panel.querySelectorAll("[data-act='budget-del']").length === 3, "수정·삭제 버튼이 그대로 붙어 있다");
assert(document.querySelector(`.bcal-day[data-date="${dayKey(1)}"]`).classList.contains("on"), "선택한 날짜 칸 on 강조");

// 연필 → 수정 시트
await click(panel.querySelector("[data-act='budget-edit']"));
assert(document.querySelector(".sheet") !== null && document.querySelector(".sheet-head h3").textContent.includes("내역 수정"), "연필을 누르면 수정 시트가 열린다");
await click(document.querySelector(".sheet [data-close]"));

// 같은 날 다시 누르면 닫힘
await click(document.querySelector(`.bcal-day[data-date="${dayKey(1)}"]`));
assert(!document.querySelector(".bcal-panel"), "같은 날 다시 누르면 닫힌다");
await click(document.querySelector(`.bcal-day[data-date="${dayKey(1)}"]`));
await click(document.querySelector("[data-act='budget-day-close']"));
assert(!document.querySelector(".bcal-panel"), "닫기 버튼으로 닫힌다");

// 필터
await click(document.querySelector("[data-act='budget-filter'][data-id='income']"));
assert(document.querySelectorAll(".bcal-amt.out").length === 0 && document.querySelectorAll(".bcal-amt.in").length === incDays, "수입 필터: 수입만 보인다");
await click(document.querySelector("[data-act='budget-filter'][data-id='expense']"));
assert(document.querySelectorAll(".bcal-amt.in").length === 0 && document.querySelectorAll(".bcal-amt.out").length === expDays, "지출 필터: 지출만 보인다");
await click(document.querySelector("[data-act='budget-filter'][data-id='all']"));
assert(document.querySelectorAll(".bcal-amt.in").length === incDays && document.querySelectorAll(".bcal-amt.out").length === expDays, "전체 필터: 둘 다 보인다");

// 월 이동
await click(document.querySelector("[data-act='budget-month-shift'][data-delta='-1']"));
assert(text().includes(`${prevMonthDate.getFullYear()}년 ${prevMonthDate.getMonth() + 1}월`), "이전 달 화살표");
assert(document.querySelectorAll(".bcal-amt").length === 0, "내역 없는 이전 달은 금액이 비어 있다");
await click(document.querySelector("[data-act='budget-month-shift'][data-delta='1']"));
assert(text().includes(`${YEAR}년 ${MONTH}월`), "다음 달 화살표로 돌아온다");

// 내역 펼치기/접기
await click(document.querySelector("[data-act='budget-more'][data-key='expense']"));
assert(document.querySelector("#budgetSecBody-expense").hidden === false, "지출 헤더 탭 → 펼쳐진다");
assert(document.querySelector("[data-act='budget-more'][data-key='expense'] .budget-sec-arrow").textContent === "▾", "펼친 화살표 ▾");
assert(document.querySelectorAll("#budgetSecBody-expense .item").length === expCount, `펼치면 지출 ${expCount}건 모두 보인다`);
await click(document.querySelector("[data-act='budget-more'][data-key='income']"));
assert(document.querySelector("#budgetSecBody-income").hidden === false, "수입 헤더 탭 → 펼쳐진다");
await click(document.querySelector("[data-act='budget-more'][data-key='expense']"));
assert(document.querySelector("#budgetSecBody-expense").hidden === true, "다시 누르면 접힌다");

if (failures) { console.error(`\n${failures}개 실패`); process.exitCode = 1; }
else console.log("\n미니앱 가계부 달력 테스트 통과");
process.exit(process.exitCode || 0);
