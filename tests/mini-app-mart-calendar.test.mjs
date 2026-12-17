// 정가네 피클 미니앱 '알뜰 > 마트행사' 달력 뷰 검증
// - 월간 달력 · 월 이동 · 오늘 버튼 · 날짜 탭 필터 · 전체 보기 토글
// - 12/17 · 12/15~12/22 · YYYY-MM-DD 날짜 파싱
// - 기존 행사 추가 폼 · 장보기 담기 호환
import { existsSync, readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const PAGE = "../../mini-apps/jeonggane/index.html";
if (!existsSync(PAGE)) {
  console.log("미니앱 페이지가 없어 건너뜁니다: " + PAGE);
  process.exit(0);
}
const html = readFileSync(PAGE, "utf8");

const today = new Date();
today.setHours(0, 0, 0, 0);
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const md = d => `${d.getMonth() + 1}/${d.getDate()}`;
const shift = n => {
  const d = new Date(today);
  d.setDate(d.getDate() + n);
  return d;
};
const YEAR = today.getFullYear();
const MONTH = today.getMonth() + 1;
const MONTH_KEY = `${YEAR}-${pad(MONTH)}`;
const TODAY_KEY = iso(today);
const lastDayOfMonth = new Date(YEAR, MONTH, 0).getDate();
const otherDay = today.getDate() === 1 ? 2 : 1;
const otherKey = `${YEAR}-${pad(MONTH)}-${pad(otherDay)}`;

const events = [
  { id: "evt-1", shop: "세일마트 고현점", name: "오늘특가 대란", price: 3980, date: md(today), memo: "오늘 한정", createdAt: "2026-12-17T01:00:00.000Z" },
  { id: "evt-2", shop: "롯데마트", name: "오늘만 만두 1+1", price: 0, date: md(today), memo: "가격 확인 중", createdAt: "2026-12-17T01:00:00.000Z" },
  { id: "evt-3", shop: "세일마트 고현점", name: "주간 행사 상품", price: 2480, date: `${md(shift(-2))}~${md(shift(5))}`, memo: "주간", createdAt: "2026-12-17T01:00:00.000Z" },
  { id: "evt-4", shop: "롯데마트", name: "다른날 행사", price: 7900, date: md(new Date(YEAR, MONTH - 1, otherDay)), memo: "다른 날", createdAt: "2026-12-17T01:00:00.000Z" },
  { id: "evt-5", shop: "홈플러스", name: "ISO 날짜 행사", price: 1000, date: iso(shift(1)), memo: "ISO 형식", createdAt: "2026-12-17T01:00:00.000Z" }
];

const initialData = {
  ok: true,
  month: MONTH_KEY,
  today: TODAY_KEY,
  memo: { memos: [] },
  coupons: { coupons: [], key: "coupons-v1" },
  shopping: {
    shopping: [{ name: "만두", done: false }],
    fridge: [{ name: "치킨텐더" }],
    freezer: [],
    events: events
  },
  cards: { cards: [], memberships: [] },
  deals: { records: [] },
  house: { tasks: [] },
  kids: { items: [] },
  meal: { month: MONTH_KEY, family: { today: {} }, institutions: [] },
  settings: { institutions: [], children: [] }
};

const calls = [];
const dom = new JSDOM(html, {
  url: "https://mini.test/",
  runScripts: "dangerously",
  pretendToBeVisual: true,
  beforeParse(window) {
    window.initialData = JSON.parse(JSON.stringify(initialData));
    window.scrollTo = () => {};
    window.fetch = async (path, options) => {
      const body = options && options.body ? JSON.parse(options.body) : null;
      calls.push({ path, body });
      let payload = { ok: true };
      if (path === "api/shopping" && body && body.action === "addEvent") {
        initialData.shopping.events.unshift({ shop: body.shop, name: body.name, price: body.price, date: body.date, memo: body.memo });
      }
      if (path === "api/load") payload = JSON.parse(JSON.stringify(initialData));
      if (path === "api/budget") payload = { ok: true, ready: false };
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
const tick = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms));
const click = async el => {
  if (!el) { console.error("✗ 요소 없음"); failures++; return; }
  el.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await tick(30);
};

await tick(60);
await click(document.querySelector('#tabbar button[data-tab="savings"]'));
await tick(30);
await click(document.querySelector('[data-act="sub-tab"][data-id="savings"][data-sub="events"]'));
await tick(30);

assert(document.querySelector(".mart-cal-card") !== null, "마트행사 달력 카드가 있다");
assert(text().includes(`${YEAR}년 ${MONTH}월`), "이번 달 제목");
assert(document.querySelectorAll("[data-act=\"event-day\"]").length === lastDayOfMonth, "이번 달 날짜 칸: " + lastDayOfMonth);
assert(document.querySelector(`[data-act="event-day"][data-id="${TODAY_KEY}"]`).classList.contains("is-today"), "오늘 칸 is-today");
assert(document.querySelector(`[data-act="event-day"][data-id="${TODAY_KEY}"]`).classList.contains("on"), "처음에는 오늘 날짜가 선택");
assert(document.querySelector(`[data-id="${TODAY_KEY}"] .mart-dot.mart-sale`) !== null, "오늘 칸 세일마트 점");
assert(document.querySelector(`[data-id="${TODAY_KEY}"] .mart-dot.mart-lotte`) !== null, "오늘 칸 롯데마트 점");
assert(document.querySelector(`[data-id="${TODAY_KEY}"] .mart-day-count`) !== null, "오늘 칸 행사 건수");

assert(text().includes("오늘특가 대란") && text().includes("오늘만 만두 1+1") && text().includes("주간 행사 상품"), "오늘 행사·주간 행사가 목록에 보인다");
assert(!text().includes("다른날 행사"), "다른 날 행사는 오늘 목록에 없다");
assert(text().includes("가격 미정"), "가격 0은 '가격 미정'");
assert(text().includes("오늘만") && text().includes("오늘 진행 중"), "오늘 행사 강조 배지");

await click(document.querySelector(`[data-act="event-day"][data-id="${otherKey}"]`));
assert(document.querySelector(`[data-id="${otherKey}"]`).classList.contains("on"), "탭한 날짜가 선택");
assert(text().includes("다른날 행사") && !text().includes("오늘특가 대란"), "탭한 날 행사만 필터");

await click(document.querySelector('[data-act="event-view-toggle"]'));
assert(document.querySelectorAll(".mart-event").length === events.length, "전체 보기에서 모든 행사: " + events.length + "건");
assert(text().includes("다른날 행사") && text().includes("오늘특가 대란") && text().includes("ISO 날짜 행사"), "전체 보기 목록");
assert(text().includes("날짜별 보기"), "전체 보기에서 버튼이 '날짜별 보기'");
await click(document.querySelector('[data-act="event-view-toggle"]'));
assert(!text().includes("날짜별 보기"), "날짜별 보기로 복귀");

await click(document.querySelector('[data-act="event-month"][data-id="1"]'));
const nextDate = new Date(YEAR, MONTH, 1);
assert(text().includes(`${nextDate.getFullYear()}년 ${nextDate.getMonth() + 1}월`), "▶ 다음 달");
await click(document.querySelector('[data-act="event-month"][data-id="-1"]'));
assert(text().includes(`${YEAR}년 ${MONTH}월`), "◀ 이전 달");
await click(document.querySelector('[data-act="event-today"]'));
assert(document.querySelector(`[data-id="${TODAY_KEY}"]`).classList.contains("on"), "오늘 버튼");

// ISO 형식 날짜
if (iso(shift(1)).slice(0, 7) === MONTH_KEY) {
  await click(document.querySelector(`[data-act="event-day"][data-id="${iso(shift(1))}"]`));
  assert(text().includes("ISO 날짜 행사"), "ISO 형식 날짜 행사가 보인다");
} else {
  await click(document.querySelector('[data-act="event-month"][data-id="1"]'));
  assert(text().includes("ISO 날짜 행사"), "ISO 형식 날짜 행사가 다음 달 달력에 보인다");
}

// 오늘로 돌아와 장보기 담기
await click(document.querySelector('[data-act="event-today"]'));
await click(document.querySelector('[data-act="event-add-shop"]'));
assert(calls.some(c => c.path === "api/shopping" && c.body.action === "addShopping" && c.body.name === "세일마트 고현점 오늘특가 대란"), "장보기 담기 요청");

// 행사 추가
document.getElementById("evShop").value = "홈플러스";
document.getElementById("evName").value = "미니앱 추가 행사";
document.getElementById("evPrice").value = "9900";
document.getElementById("evDate").value = `${MONTH}/${pad(otherDay)}`;
document.getElementById("evMemo").value = "메모";
document.getElementById("eventForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
await tick(40);
assert(calls.some(c => c.path === "api/shopping" && c.body.action === "addEvent" && c.body.name === "미니앱 추가 행사" && c.body.date === `${MONTH}/${pad(otherDay)}`), "행사 추가 요청");
assert(text().includes("미니앱 추가 행사"), "추가한 행사가 그 날짜 목록에 보인다");

if (failures) {
  console.error("미니앱 마트행사 달력 검증 실패 " + failures + "건");
} else {
  console.log("미니앱 마트행사 달력 검증 통과");
}
window.close();
process.exit(failures ? 1 : 0);
