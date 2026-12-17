// 알뜰 > 마트행사 달력 뷰 검증
// - 월간 달력 · 월 이동(◀/▶) · 오늘 버튼
// - 날짜 탭 필터 · 전체 보기 토글
// - 12/17, 12/15~12/22, 2026-12-17 형식 파싱
// - 기존 행사 추가 폼 · 장보기 담기 · 삭제 호환
import { JSDOM } from "jsdom";

const dom = new JSDOM('<!doctype html><html><body><div id="app"></div></body></html>', {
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

function assert(condition, label) {
  if (!condition) {
    console.error("✗ " + label);
    process.exitCode = 1;
  } else {
    console.log("✓ " + label);
  }
}

const tick = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
const text = () => window.document.querySelector("#app").textContent.replace(/\s+/g, " ");
const click = async element => {
  element.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await tick(20);
};
const set = (selector, value) => {
  const field = window.document.querySelector(selector);
  field.value = value;
  field.dispatchEvent(new window.Event("input", { bubbles: true }));
};
const submit = async selector => {
  window.document.querySelector(selector).dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  await tick(30);
};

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
const TODAY_KEY = iso(today);
const YEAR = today.getFullYear();
const MONTH = today.getMonth() + 1;
const MONTH_KEY = `${YEAR}-${pad(MONTH)}`;

// 같은 달 안에서 오늘과 다른 날 하루를 고른다(월 경계와 상관없이 살아 있게).
const lastDayOfMonth = new Date(YEAR, MONTH, 0).getDate();
const otherDay = today.getDate() === 1 ? 2 : 1;
const otherKey = `${YEAR}-${pad(MONTH)}-${pad(otherDay)}`;

// 주간 행사 범위: 오늘을 포함하는 범위(달을 넘어가도 파서가 이어서 잡는다).
const rangeStart = shift(-2);
const rangeEnd = shift(5);

const events = [
  {
    id: "evt-test-01", shop: "세일마트 고현점", name: "오늘특가 대란", price: 3980,
    date: md(today), memo: "오늘 하루 한정", createdAt: "2026-12-17T01:00:00.000Z"
  },
  {
    id: "evt-test-02", shop: "롯데마트", name: "오늘만 만두 1+1", price: 0,
    date: md(today), memo: "가격 확인 중", createdAt: "2026-12-17T01:00:00.000Z"
  },
  {
    id: "evt-test-03", shop: "세일마트 고현점", name: "주간 행사 상품", price: 2480,
    date: `${md(rangeStart)}~${md(rangeEnd)}`, memo: "주간", createdAt: "2026-12-17T01:00:00.000Z"
  },
  {
    id: "evt-test-04", shop: "롯데마트", name: "다른날 행사", price: 7900,
    date: md(new Date(YEAR, MONTH - 1, otherDay)), memo: "다른 날", createdAt: "2026-12-17T01:00:00.000Z"
  },
  {
    id: "evt-test-05", shop: "홈플러스", name: "ISO 날짜 행사", price: 1000,
    date: iso(shift(1)), memo: "ISO 형식", createdAt: "2026-12-17T01:00:00.000Z"
  }
];

const { rows } = await import("./supabase-stub.js");
rows.clear();
rows.set("shopping-fridge", {
  shopping: [{ name: "만두", done: false }, { name: "귀리", done: false }],
  fridge: [{ name: "오삼겹" }],
  freezer: [{ name: "치킨텐더" }],
  events: JSON.parse(JSON.stringify(events))
});

await import("./app.bundle.js");
await tick(30);

const preview = window.__famPreview;
preview.setSession();
await preview.openTab("savings");
await tick(50);
await click(window.document.querySelector('[data-subtab="savings"][data-sub="events"]'));
await tick(50);

// 1) 달력이 상단에 바로 보인다
const cal = window.document.querySelector(".mart-calendar-card");
assert(cal !== null, "마트행사 달력 카드가 있다");
assert(text().includes(`${YEAR}년 ${MONTH}월`), "이번 달 제목이 보인다");
assert(cal.querySelectorAll("[data-mart-day]").length === lastDayOfMonth, "이번 달 날짜 칸이 모두 있다: " + lastDayOfMonth);
assert(window.document.querySelector(`[data-mart-day="${TODAY_KEY}"].is-today`) !== null, "오늘 날짜 칸에 is-today 표시");
assert(window.document.querySelector(`[data-mart-day="${TODAY_KEY}"].is-selected`) !== null, "처음에는 오늘 날짜가 선택된다");
assert(window.document.querySelector(`[data-mart-day="${TODAY_KEY}"] .mart-dot.mart-sale`) !== null, "오늘 칸에 세일마트 색 점");
assert(window.document.querySelector(`[data-mart-day="${TODAY_KEY}"] .mart-dot.mart-lotte`) !== null, "오늘 칸에 롯데마트 색 점");
assert(text().includes("세일마트 고현점") && text().includes("롯데마트"), "달력 범례에 마트 이름이 있다");
assert(window.document.querySelector(`.mart-day-count`) !== null, "날짜 칸에 행사 건수 배지");
assert(window.document.querySelector("#martPrevMonth") !== null && window.document.querySelector("#martNextMonth") !== null, "월 이동 버튼 ◀ ▶");
assert(window.document.querySelector("#martToday") !== null, "오늘 버튼");

// 2) 처음에는 오늘 행사만 아래 목록에 보인다
assert(text().includes("오늘특가 대란") && text().includes("오늘만 만두 1+1"), "오늘 행사가 목록에 보인다");
assert(text().includes("주간 행사 상품"), "오늘을 포함한 주간 행사도 보인다");
assert(!text().includes("다른날 행사"), "다른 날 행사는 오늘 목록에 없다");
assert(text().includes("가격 미정"), "가격 0인 행사는 '가격 미정'으로 보인다");
assert(text().includes("오늘 진행 중") && text().includes("오늘만"), "오늘 행사에 강조 배지");

// 3) 다른 날짜를 탭하면 그날 행사만 필터
await click(window.document.querySelector(`[data-mart-day="${otherKey}"]`));
assert(window.document.querySelector(`[data-mart-day="${otherKey}"].is-selected`) !== null, "탭한 날짜가 선택 표시");
assert(text().includes("다른날 행사"), "탭한 날 행사가 목록에 보인다");
assert(!text().includes("오늘특가 대란"), "오늘 행사는 탭한 날 목록에서 빠진다");
assert(text().includes(`${MONTH}월 ${otherDay}일`), "목록 제목에 선택한 날짜");

// 4) 전체 보기 토글
await click(window.document.querySelector("#martViewToggle"));
assert(window.document.querySelectorAll(".event-record").length === events.length, "전체 보기에서 모든 행사가 보인다: " + events.length + "건");
assert(text().includes("다른날 행사") && text().includes("오늘특가 대란") && text().includes("ISO 날짜 행사"), "전체 보기 목록에 모든 행사");
assert(window.document.querySelector("#martViewToggle").textContent.includes("날짜별 보기"), "전체 보기에서 버튼이 '날짜별 보기'로 바뀐다");
await click(window.document.querySelector("#martViewToggle"));
assert(!window.document.querySelector("#martViewToggle").textContent.includes("날짜별 보기"), "날짜별 보기로 되돌아온다");

// 5) 월 이동 ◀ ▶ 과 오늘 버튼
await click(window.document.querySelector("#martNextMonth"));
const nextDate = new Date(YEAR, MONTH, 1);
assert(text().includes(`${nextDate.getFullYear()}년 ${nextDate.getMonth() + 1}월`), "▶ 다음 달로 이동");
await click(window.document.querySelector("#martPrevMonth"));
assert(text().includes(`${YEAR}년 ${MONTH}월`), "◀ 이전 달로 복귀");
await click(window.document.querySelector("#martToday"));
assert(window.document.querySelector(`[data-mart-day="${TODAY_KEY}"].is-selected`) !== null, "오늘 버튼이 오늘 날짜를 선택");

// 6) ISO 형식(2026-12-17 등) 날짜가 달력에 잡힌다
if (iso(shift(1)).slice(0, 7) === MONTH_KEY) {
  await click(window.document.querySelector(`[data-mart-day="${iso(shift(1))}"]`));
  assert(text().includes("ISO 날짜 행사"), "ISO 형식 날짜 행사가 그 날짜에 보인다");
} else {
  // 다음 달 첫날이면 ▶ 로 넘겨서 확인
  await click(window.document.querySelector("#martNextMonth"));
  assert(text().includes("ISO 날짜 행사"), "ISO 형식 날짜 행사가 다음 달 달력에 보인다");
}

// 7) 기존 행사 추가 폼 · 장보기 담기 · 삭제
await click(window.document.querySelector("#martToday"));
set("#eventShop", "홈플러스");
set("#eventName", "새 행사 상품");
set("#eventPrice", "12900");
set("#eventDate", `${MONTH}/${pad(otherDay)}`);
set("#eventMemo", "메모 테스트");
await submit("#eventForm");
const afterAdd = rows.get("shopping-fridge");
assert(afterAdd.events.length === events.length + 1 && afterAdd.events[0].name === "새 행사 상품", "새 행사가 events 맨 앞에 저장된다");
assert(afterAdd.events[0].id && afterAdd.events[0].createdAt, "새 행사에 id·createdAt가 붙는다");
assert(afterAdd.fridge.length === 1 && afterAdd.freezer.length === 1 && afterAdd.shopping.length === 2, "다른 목록은 그대로 보존된다");
assert(text().includes("새 행사 상품"), "저장한 행사가 그 날짜 목록에 보인다");

await click(window.document.querySelector("[data-add-shopping]"));
await tick(30);
assert(rows.get("shopping-fridge").shopping.some(item => item.name.includes("새 행사 상품")), "장보에 담기 버튼이 동작한다");

await click(window.document.querySelector("[data-delete-event]"));
await tick(30);
assert(rows.get("shopping-fridge").events.length === events.length, "삭제 버튼이 동작한다");
assert(!text().includes("새 행사 상품"), "삭제한 행사가 목록에서 빠진다");

console.log(errors.length ? "오류: " + errors.join(" / ") : "JS 오류 0건");
if (errors.length) process.exitCode = 1;
