// 정가네 미니앱 6개 탭 · 냉장실/냉동실 · 알뜰(쿠폰/마트행사/핫딜) · 돈관리 검증
// 정가네 피클 미니앱(mini-apps/jeonggane)은 웹과 같은 DB를 쓰는 별도 페이지라
// 웹 저장소 테스트에서도 같은 워크스페이스에 있으면 함께 검증한다(없으면 건너뜀).
import { existsSync, readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const PAGE = "../../mini-apps/jeonggane/index.html";
if (!existsSync(PAGE)) {
  console.log("미니앱 페이지가 없어 건너뜁니다: " + PAGE);
  process.exit(0);
}
const html = readFileSync(PAGE, "utf8");

const initialData = {
  ok: true,
  month: "2026-12",
  today: "2026-12-06",
  memo: { memos: [{ id: "m1", text: "우유 사기", createdAt: "2026-12-06T01:00:00.000Z" }] },
  coupons: { coupons: [{ id: "cpn-gs25", type: "offline", brand: "GS25", title: "GS25 50% 할인", used: false, expiresAt: "2099-12-20" }], key: "coupons-v1" },
  shopping: {
    shopping: [{ name: "만두", done: false }],
    fridge: [{ name: "치킨텐더" }, { name: "소불고기" }],
    freezer: [],
    events: [{ shop: "세일마트", name: "왕란 30구", price: 5980, date: "12/1~12/7", memo: "" }]
  },
  cards: { cards: [], memberships: [] },
  deals: { records: [{ shop: "G마켓", name: "애들마스크 200매", price: 13790, quantity: 200, unit: "장", unitPrice: 68.95, unitLabel: "장당", date: "2026-12-06" }] },
  house: { tasks: [{ id: "1", name: "거실 청소", done: false }] },
  meal: { month: "2026-12", family: { today: { dinner: "뼈해장국" } }, institutions: [] },
  settings: { institutions: [], children: [] }
};

const calls = [];

const dom = new JSDOM(html, {
  url: "https://mini.test/",
  runScripts: "dangerously",
  pretendToBeVisual: true,
  beforeParse(window) {
    window.initialData = initialData;
    window.scrollTo = () => {};
    window.fetch = async (path, options) => {
      const body = options && options.body ? JSON.parse(options.body) : null;
      calls.push({ path, body });
      let payload = { ok: true };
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
  if (condition) {
    console.log("✓ " + label);
  } else {
    console.error("✗ " + label);
    failures++;
  }
};
const text = () => document.querySelector("#view").textContent.replace(/\s+/g, " ");
const tick = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms));
const click = async selector => {
  const el = typeof selector === "string" ? document.querySelector(selector) : selector;
  if (!el) {
    console.error("✗ 요소 없음: " + selector);
    failures++;
    return;
  }
  el.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await tick();
};

await tick(60);

// 1) 탭 바 6개
const tabLabels = [...document.querySelectorAll("#tabbar button")].map(b => b.textContent.trim());
assert(tabLabels.length === 6, "하단 탭 6개");
assert(tabLabels.join("|") === "🏠홈|🍚식단|🧊냉장고·장|🔥알뜰|💰돈관리|🧹집안일", "탭 이름: " + tabLabels.join("|"));

// 2) 홈: 오늘 요약 · 메모 · 빠른 이동
assert(text().includes("오늘의 우리집 식단"), "홈에 오늘 식단");
assert(text().includes("뼈해장국"), "오늘 저녁이 보인다");
assert(text().includes("🧊 냉장실 2개 · ❄️ 냉동실 0개"), "냉장실·냉동실 개수 요약");
assert(text().includes("우유 사기"), "메모가 보인다");
assert(text().includes("빠른 이동"), "빠른 이동이 있다");

// 3) 빠른 이동 → 알뜰
await click('[data-act="go-tab"][data-id="savings"]');
assert(text().includes("GS25 50% 할인"), "빠른 이동으로 알뜰(쿠폰함)이 열린다");
assert(document.querySelector(".subnav-btn.on").textContent.includes("쿠폰함"), "쿠폰함 칩이 켜짐");

// 4) 마트행사
await click('[data-act="sub-tab"][data-id="savings"][data-sub="events"]');
assert(text().includes("세일마트") && text().includes("왕란 30구"), "마트행사 목록이 보인다");
await click('[data-act="event-add-shop"]');
assert(calls.some(c => c.path === "api/shopping" && c.body.action === "addShopping" && c.body.name === "세일마트 왕란 30구"), "행사를 장보기에 담는 요청");

// 5) 핫딜
await click('[data-act="sub-tab"][data-id="savings"][data-sub="deals"]');
assert(text().includes("애들마스크 200매"), "핫딜 기록이 보인다");

// 6) 돈관리
await click('[data-act="sub-tab"][data-id="savings"][data-sub="coupons"]');
await click('#tabbar button[data-tab="money"]');
await tick(40);
assert(document.querySelector(".subnav-btn.on").textContent.includes("가계부"), "돈관리 기본은 가계부");
await click('[data-act="sub-tab"][data-id="money"][data-sub="cards"]');
assert(text().includes("멤버십"), "카드 화면이 열린다");

// 7) 냉장고·장
await click('#tabbar button[data-tab="shopping"]');
await tick(40);
assert(text().includes("냉장실 식재료") && text().includes("치킨텐더"), "냉장실에 기존 항목");
assert(document.querySelector('[data-act="sub-tab"][data-id="shopping"][data-sub="freezer"]') !== null, "냉동실 칩이 있다");
await click('[data-act="sub-tab"][data-id="shopping"][data-sub="freezer"]');
assert(text().includes("냉동실 식재료"), "냉동실 화면");
assert(!text().includes("치킨텐더"), "냉동실에 냉장실 항목이 섞이지 않는다");

const nameInput = document.getElementById("fridgeName");
nameInput.value = "닭다리살 2kg";
document.getElementById("fridgeForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
await tick(40);
assert(calls.some(c => c.path === "api/shopping" && c.body.action === "addFridge" && c.body.where === "freezer" && c.body.name === "닭다리살 2kg"), "냉동실 추가 요청(where=freezer)");

// 8) 냉장실로 옮기기 · 체크
await click('[data-act="sub-tab"][data-id="shopping"][data-sub="fridge"]');
assert(document.querySelector('[data-act="fridge-move"]') !== null, "냉장실 항목에 옮기기 버튼");
await click('[data-act="fridge-move"]');
assert(calls.some(c => c.path === "api/shopping" && c.body.action === "moveFridge" && c.body.where === "fridge"), "냉장실 → 냉동실 옮기기 요청");
await click('[data-act="fridge-toggle"]');
assert(calls.some(c => c.path === "api/shopping" && c.body.action === "toggleFridge"), "체크 요청");

// 9) 장보기 칩
await click('[data-act="sub-tab"][data-id="shopping"][data-sub="shopping"]');
assert(text().includes("장보기 목록") && text().includes("만두"), "장보기 목록");
assert(text().includes("마트 행사는 🔥 알뜰 탭"), "마트행사 안내");

// 10) 집안
await click('#tabbar button[data-tab="house"]');
assert(text().includes("거실 청소"), "집안일 목록");
assert(document.querySelector(".subnav") === null, "집안 탭에는 하위 칩이 없다");

console.log(failures ? `${failures}건 실패` : "미니앱 검증 통과");
window.close();
process.exit(failures ? 1 : 0);
