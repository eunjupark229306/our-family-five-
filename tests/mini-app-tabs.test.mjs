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

// 오늘·내일·지난 날짜는 오늘 기준으로 만든다(날짜가 바뀌어도 테스트가 살아 있게).
const dayOffset = offset => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const TODAY_KEY = dayOffset(0);
const TOMORROW_KEY = dayOffset(1);
const PAST_KEY = dayOffset(-3);
const SOON_KEY = dayOffset(9);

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
  kids: {
    items: [
      { id: "k-past", date: PAST_KEY, child: "이든", title: "지난 태권도", done: false, createdAt: "2026-11-20T00:00:00.000Z" },
      { id: "k-today", date: TODAY_KEY, time: "17:30", child: "이든", title: "이든 태권도", memo: "도복 챙기기", done: false, createdAt: "2026-12-01T00:00:00.000Z" },
      { id: "k-tom", date: TOMORROW_KEY, child: "가온", title: "가온 소풍", done: false, createdAt: "2026-12-02T00:00:00.000Z" },
      { id: "k-all", date: SOON_KEY, child: "전체", title: "가족 사진관", done: true, createdAt: "2026-12-03T00:00:00.000Z" }
    ]
  },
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
assert(tabLabels.join("|") === "🏠홈|🍚식단|🧊냉장고·장|🔥알뜰|💰돈관리|📅일정", "탭 이름: " + tabLabels.join("|"));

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

// 10) 일정 탭 → 하위 칩(집안일/애들일정)
await click('#tabbar button[data-tab="house"]');
assert(text().includes("거실 청소"), "집안일 목록");
const houseSubs = [...document.querySelectorAll(".subnav-btn")].map(b => b.textContent.replace(/\s+/g, ""));
assert(houseSubs.join("|") === "🧹집안일|🧒애들일정", "일정 하위 칩: " + houseSubs.join("|"));
assert(document.querySelector(".subnav-btn.on").textContent.includes("집안일"), "일정 탭 기본은 집안일");

// 11) 🧒 애들일정
await click('[data-act="sub-tab"][data-id="house"][data-sub="kids"]');
assert(text().includes("🧒 애들일정"), "애들일정 화면");
assert(text().includes("이든 태권도") && text().includes("가온 소풍"), "오늘·내일 일정이 보인다");
assert(text().includes("오늘 · D-DAY") && text().includes("내일 · D-1"), "오늘·내일 배지");
assert(text().includes("도복 챙기기"), "메모도 보인다");
assert(!text().includes("지난 태권도"), "지난 일정은 접혀 있다");
assert(text().includes("지난 일정 1건 보기"), "지난 일정 보기 버튼");
const kidOrder = [...document.querySelectorAll(".kids-card .kids-title")].map(n => n.textContent.trim());
assert(kidOrder[0] === "이든 태권도", "날짜순 정렬: " + kidOrder.join(" > "));

await click('[data-act="kid-past"]');
assert(text().includes("지난 태권도"), "지난 일정 펼치기");
await click('[data-act="kid-past"]');

await click('[data-act="kid-filter"][data-id="가온"]');
assert(text().includes("가온 소풍") && !text().includes("이든 태권도"), "가온 필터");
await click('[data-act="kid-filter"][data-id="전체"]');
assert(text().includes("이든 태권도"), "전체 필터로 복귀");

// 추가 시트
await click('[data-act="kid-add"]');
assert(document.querySelector(".sheet") && text().includes("일정 추가") === false, "추가 시트가 열린다");
const sheetText = document.querySelector(".sheet").textContent.replace(/\s+/g, " ");
assert(sheetText.includes("일정 추가"), "시트 제목");
document.getElementById("kidDate").value = TOMORROW_KEY;
document.getElementById("kidTime").value = "10:00";
document.getElementById("kidTitle").value = "겨운이 예방접종";
document.getElementById("kidMemo").value = "보건소 10시";
await click('[data-kid-pick="겨운"]');
assert(document.querySelector('[data-kid-pick="겨운"]').classList.contains("on"), "아이 선택 토글");
await click("#kidSave");
await tick(40);
const added = calls.filter(c => c.path === "api/schedule" && c.body.action === "add").pop();
assert(!!added, "일정 추가 요청");
assert(added && added.body.item.title === "겨운이 예방접종" && added.body.item.child === "겨운"
  && added.body.item.date === TOMORROW_KEY && added.body.item.time === "10:00" && added.body.item.memo === "보건소 10시", "추가 요청 내용");

// 체크
await click('[data-act="kid-toggle"]');
const toggled = calls.filter(c => c.path === "api/schedule" && c.body.action === "toggle").pop();
assert(!!toggled && toggled.body.done === true, "완료 체크 요청");

// 수정
await click('[data-act="kid-edit"]');
const editSheet = document.querySelector(".sheet").textContent.replace(/\s+/g, " ");
assert(editSheet.includes("일정 수정"), "수정 시트");
assert(document.getElementById("kidTitle").value === "이든 태권도", "수정 시 현재 값 채움");
document.getElementById("kidTitle").value = "이든 태권도(보강)";
await click("#kidSave");
const updated = calls.filter(c => c.path === "api/schedule" && c.body.action === "update").pop();
assert(!!updated && updated.body.id === "k-today" && updated.body.item.title === "이든 태권도(보강)", "수정 요청 내용");

// 삭제(확인 시트에서 한 번 더 누른다)
await click('[data-act="kid-del"]');
assert(document.querySelector(".sheet"), "삭제 확인 시트");
await click("[data-yes]");
await tick(40);
const deleted = calls.filter(c => c.path === "api/schedule" && c.body.action === "delete").pop();
assert(!!deleted && deleted.body.id === "k-today", "삭제 요청");

// 집안일 화면으로 복귀
await click('[data-act="sub-tab"][data-id="house"][data-sub="household"]');
assert(text().includes("거실 청소"), "집안일 화면으로 돌아온다");

console.log(failures ? `${failures}건 실패` : "미니앱 검증 통과");
window.close();
process.exit(failures ? 1 : 0);
