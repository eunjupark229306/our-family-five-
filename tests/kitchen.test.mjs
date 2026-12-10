// 6개 탭 개편 · 냉장실/냉동실 분리 · 알뜰(쿠폰/마트행사/핫딜) · 돈관리(가계부/카드) 검증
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

const { rows } = await import("./supabase-stub.js");

rows.clear();
rows.set("shopping-fridge", {
  shopping: [
    { name: "만두", done: false },
    { name: "귀리", done: true }
  ],
  fridge: [
    { name: "치킨텐더" },
    { name: "소불고기" }
  ],
  events: [
    { shop: "세일마트", name: "왕란 30구", price: 5980, date: "12/1~12/7", memo: "" }
  ]
});
rows.set("coupons-v1", { coupons: [{ id: "cpn-gs25", type: "offline", brand: "GS25", title: "GS25 50% 할인", used: false, expiresAt: "2099-12-20" }] });
rows.set("hot-deals", { records: [{ shop: "G마켓", name: "애들마스크 200매", price: 13790, quantity: 200, unit: "장", unitPrice: 68.95, unitLabel: "장당", date: "2026-12-06" }] });
rows.set("household-management", { tasks: [{ id: "1", name: "거실 청소", done: false }] });
rows.set("가족 메모장", { memos: [{ id: "m1", text: "우유 사기", createdAt: "2026-12-06T01:00:00.000Z" }] });

await import("./app.bundle.js");
await tick(30);

const preview = window.__famPreview;
preview.setSession();

// 1) 홈: 오늘 요약 · 메모장 · 빠른 이동
await preview.renderHome();
await tick(60);
assert(text().includes("오늘 요약"), "홈에 오늘 요약이 있다");
assert(text().includes("우유 사기"), "홈 메모장에 기존 메모가 보인다");
assert(text().includes("빠른 이동"), "홈에 빠른 이동이 있다");
const quickLabels = [...window.document.querySelectorAll(".quick-card .quick-name")].map(node => node.textContent.trim());
assert(quickLabels.length === 5 && quickLabels.join("|") === "식단|냉장고·장|알뜰|돈관리|일정", "빠른 이동 5개: " + quickLabels.join("|"));
assert(text().includes("장볼 것"), "오늘 요약에 장볼 것이 있다");

// 2) 냉장고·장: 기존 냉장고 데이터가 냉장실로 보인다
await preview.openTab("kitchen");
await tick(40);
assert(window.document.querySelector('[data-page="kitchen"]') !== null, "냉장고·장 화면이 열린다");
assert(text().includes("치킨텐더") && text().includes("소불고기"), "기존 냉장고 항목이 냉장실에 보인다");
assert(window.document.querySelector(".qtab.on").textContent.includes("냉장고"), "상단 탭에서 냉장고·장이 활성");

// 3) 냉동실: 비어 있다
await click(window.document.querySelector('[data-subtab="kitchen"][data-sub="freezer"]'));
await tick(30);
assert(text().includes("냉동실 식재료"), "냉동실 화면이 열린다");
assert(text().includes("냉동실에 넣어 둔 식재료가 없어요"), "냉동실은 비어 있다");
assert(!text().includes("치킨텐더"), "냉동실 화면에 냉장실 항목이 섞이지 않는다");

// 4) 냉동실에 추가
set("#fridgeName", "닭다리살 2kg");
await submit("#fridgeForm");
const savedFreezer = rows.get("shopping-fridge");
assert(savedFreezer.freezer.length === 1 && savedFreezer.freezer[0].name === "닭다리살 2kg", "냉동실 항목이 freezer에 저장된다");
assert(savedFreezer.fridge.length === 2, "냉장실 목록은 그대로다");
assert(text().includes("닭다리살 2kg"), "추가한 냉동실 항목이 화면에 보인다");

// 5) 냉동실 항목 체크(다 씀)
const freezerBox = window.document.querySelector("[data-check-fridge]");
freezerBox.checked = true;
freezerBox.dispatchEvent(new window.Event("change", { bubbles: true }));
await tick(40);
assert(rows.get("shopping-fridge").freezer[0].done === true, "냉동실 항목 체크가 저장된다");

// 6) 냉동실 항목을 냉장실로 옮기기
await click(window.document.querySelector("[data-move-fridge]"));
await tick(40);
const moved = rows.get("shopping-fridge");
assert(moved.freezer.length === 0, "옮기면 냉동실에서 빠진다");
assert(moved.fridge.some(item => item.name === "닭다리살 2kg"), "냉장실로 옮겨진다");

// 7) 장보기 칩
await click(window.document.querySelector('[data-subtab="kitchen"][data-sub="shopping"]'));
await tick(30);
assert(text().includes("장보기 목록") && text().includes("만두"), "장보기 목록이 보인다");
assert(!text().includes("마트 행사"), "마트 행사는 알뜰 탭으로 옮겨졌다");

// 8) 알뜰: 쿠폰 → 마트행사 → 핫딜
await click(window.document.querySelector('[data-nav="savings"]'));
await tick(40);
assert(text().includes("GS25 50% 할인"), "알뜰 기본 화면은 쿠폰함");
await click(window.document.querySelector('[data-subtab="savings"][data-sub="events"]'));
await tick(40);
assert(text().includes("세일마트") && text().includes("왕란 30구"), "마트행사에 기존 행사가 보인다");
assert(window.document.querySelector('[data-page="events"]') !== null, "마트행사 화면이 열린다");

set("#eventShop", "홈플러스");
set("#eventName", "삼겹살 1kg");
set("#eventPrice", "12900");
set("#eventDate", "12/8~12/10");
await submit("#eventForm");
const afterEvent = rows.get("shopping-fridge");
assert(afterEvent.events.length === 2 && afterEvent.events[0].name === "삼겹살 1kg", "새 행사가 shopping-fridge.events에 저장된다");
assert(afterEvent.fridge.length === 3, "행사 저장 때 냉장실 목록도 보존된다");

// 장보기에 담기
await click(window.document.querySelector("[data-add-shopping]"));
await tick(40);
assert(rows.get("shopping-fridge").shopping.some(item => item.name.includes("삼겹살")), "행사를 장보기 목록에 담는다");

await click(window.document.querySelector('[data-subtab="savings"][data-sub="deals"]'));
await tick(40);
assert(text().includes("애들마스크 200매"), "핫딜기록에 기존 기록이 보인다");
assert(window.document.querySelector('[data-page="deals"]') !== null, "핫딜 화면이 열린다");

await click(window.document.querySelector('[data-subtab="savings"][data-sub="coupons"]'));
await tick(40);
assert(text().includes("GS25 50% 할인") && window.document.querySelector('[data-page="coupons"]') !== null, "쿠폰함으로 돌아온다");

// 9) 돈관리: 가계부 → 카드
await click(window.document.querySelector('[data-nav="money"]'));
await tick(60);
assert(text().includes("가계부"), "돈관리 기본 화면은 가계부");
assert(text().includes("1,897,090"), "한 달 예산 1,897,090원이 보인다");
await click(window.document.querySelector('[data-subtab="money"][data-sub="cards"]'));
await tick(60);
assert(window.document.querySelector('[data-page="cards"]') !== null, "카드 화면이 열린다");
assert(window.document.querySelector(".qtab.on").textContent.includes("돈관리"), "카드 화면에서도 돈관리 탭이 활성");
await click(window.document.querySelector('[data-subtab="money"][data-sub="budget"]'));
await tick(60);
assert(text().includes("정가네 가계부"), "가계부로 돌아온다");

// 10) 일정 탭 → 집안일(기존 화면 그대로)
await click(window.document.querySelector('[data-nav="house"]'));
await tick(40);
assert(text().includes("거실 청소"), "집안일 항목이 보인다");
assert(window.document.querySelector(".qtab.on").textContent.includes("일정"), "일정 탭이 활성");
assert(window.document.querySelector(".subnav-btn.on").textContent.includes("집안일"), "일정 탭 기본 화면은 집안일");

console.log(errors.length ? "오류: " + errors.join(" / ") : "JS 오류 0건");
if (errors.length) process.exitCode = 1;
