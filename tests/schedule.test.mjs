// 📅 일정 탭(🧹 집안일 · 🧒 애들일정) 검증
// - 기존 집안일(household-management)은 그대로 살아 있고, 하위 칩으로 갈라진다.
// - 애들일정은 family_data의 "kids-schedules"({ items: [...] })에 읽고 쓴다.
// - 아이별 필터, 오늘·내일 배지, 지난 일정 접기, 추가·수정·삭제·완료가 모두 왕복한다.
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

window.alert = message => { alerts.push(String(message)); };
window.confirm = () => true;
global.alert = window.alert;
global.confirm = window.confirm;
const alerts = [];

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
  await tick(40);
};

// 오늘·내일·지난 날짜를 오늘 기준으로 만든다.
const day = offset => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const TODAY = day(0);
const TOMORROW = day(1);
const PAST = day(-2);
const NEXTWEEK = day(6);

const { rows } = await import("./supabase-stub.js");

rows.clear();
rows.set("household-management", { tasks: [{ id: "h1", name: "거실 청소", done: false }] });
rows.set("kids-schedules", {
  items: [
    { id: "k-past", date: PAST, child: "이든", title: "지난 태권도", done: false, createdAt: "2026-12-01T00:00:00.000Z" },
    { id: "k-today", date: TODAY, time: "17:30", child: "이든", title: "이든 태권도", memo: "도복 챙기기", done: false, createdAt: "2026-12-02T00:00:00.000Z" },
    { id: "k-tom", date: TOMORROW, child: "가온", title: "가온 소풍", done: false, createdAt: "2026-12-03T00:00:00.000Z" },
    { id: "k-all", date: NEXTWEEK, child: "전체", title: "가족 사진관", done: true, createdAt: "2026-12-04T00:00:00.000Z" }
  ],
  note: "지워지면 안 되는 메모"
});

await import("./app.bundle.js");
await tick(30);

const preview = window.__famPreview;
preview.setSession();

// 1) 홈 요약: 오늘·내일 애들일정이 한눈에
await preview.renderHome();
await tick(120);
assert(text().includes("오늘·내일 애들일정"), "홈 요약에 오늘·내일 애들일정 칸");
const note = window.document.querySelector("#today-note");
assert(note && note.textContent.includes("이든 태권도"), "홈 한 줄에 오늘 일정 제목");
assert(note && note.textContent.includes("가온 소풍"), "홈 한 줄에 내일 일정 제목");
assert(note && note.textContent.includes("집안일 1개"), "홈 한 줄에 남은 집안일");
assert(note.textContent.includes("외 0건") === false, "3건 이하면 '외 N건'을 붙이지 않는다");

// 2) 일정 탭 → 집안일 화면(기존 그대로) + 하위 칩
await click(window.document.querySelector('[data-nav="house"]'));
await tick(80);
assert(text().includes("🧹 집안일"), "일정 탭 첫 화면은 집안일");
assert(text().includes("거실 청소"), "기존 집안일 항목이 그대로 보인다");
const houseSubs = [...window.document.querySelectorAll(".subnav-btn")].map(node => node.textContent.replace(/\s+/g, ""));
assert(houseSubs.join("|") === "🧹집안일|🧒애들일정", "하위 칩: " + houseSubs.join("|"));
assert(window.document.querySelector(".subnav-btn.on").textContent.includes("집안일"), "집안일 칩이 켜짐");

// 3) 🧒 애들일정
await click(window.document.querySelector('[data-subtab="house"][data-sub="kids"]'));
await tick(60);
assert(text().includes("🧒 애들일정"), "애들일정 화면이 열린다");
assert(text().includes("이든 태권도"), "오늘 일정이 보인다");
assert(text().includes("오늘 · D-DAY"), "오늘 일정에 D-DAY 배지");
assert(text().includes("내일 · D-1"), "내일 일정에 D-1 배지");
assert(text().includes("17:30"), "시간이 함께 보인다");
assert(text().includes("도복 챙기기"), "메모가 함께 보인다");
assert(!text().includes("지난 태권도"), "지난 일정은 기본으로 접혀 있다");
assert(text().includes("지난 일정 1건 보기"), "지난 일정 보기 버튼");

// 오늘 → 내일 순서
const order = [...window.document.querySelectorAll(".sched-card .sched-title")].map(node => node.textContent.trim());
assert(order[0] === "이든 태권도" && order[1] === "가온 소풍", "날짜순 정렬: " + order.join(" > "));

// 4) 지난 일정 펼치기
await click(window.document.querySelector("#schedPastToggle"));
await tick(40);
assert(text().includes("지난 태권도"), "지난 일정이 펼쳐진다");
assert(window.document.querySelector("#schedPastToggle").textContent.includes("접기"), "접기 버튼으로 바뀐다");
await click(window.document.querySelector("#schedPastToggle"));
await tick(40);

// 5) 아이별 필터
const filters = [...window.document.querySelectorAll("[data-sched-filter]")].map(node => node.textContent.replace(/\s+/g, "").replace(/\d+/g, ""));
assert(filters.join("|") === "전체|이든|가온|겨운", "아이별 필터: " + filters.join("|"));
await click(window.document.querySelector('[data-sched-filter="이든"]'));
await tick(40);
assert(text().includes("이든 태권도") && !text().includes("가온 소풍"), "이든 필터에는 이든 일정만");
await click(window.document.querySelector('[data-sched-filter="가온"]'));
await tick(40);
assert(text().includes("가온 소풍") && !text().includes("이든 태권도"), "가온 필터에는 가온 일정만");
await click(window.document.querySelector('[data-sched-filter="전체"]'));
await tick(40);

// 6) 일정 추가 — 겨운이 예방접종
await click(window.document.querySelector("#schedAdd"));
await tick(20);
const modal = window.document.querySelector("#schedModal");
assert(modal && modal.hidden === false, "추가 시트가 열린다");
await click(window.document.querySelector('[data-sched-kid="겨운"]'));
assert(window.document.querySelector('[data-sched-kid="겨운"]').classList.contains("on"), "아이 선택이 토글된다");
set("#schedDate", TOMORROW);
set("#schedTime", "10:00");
set("#schedTitle", "겨운이 예방접종");
set("#schedMemo", "보건소 10시");
await submit("#schedForm");

const saved = rows.get("kids-schedules");
assert(Array.isArray(saved?.items) && saved.items.length === 5, "새 일정이 저장됐다 (5건)");
const added = saved.items.find(item => item.title === "겨운이 예방접종");
assert(added && added.child === "겨운" && added.date === TOMORROW && added.time === "10:00", "저장된 값이 입력과 같다");
assert(added && added.done === false && !!added.createdAt && !!added.id, "완료·생성시각·id도 채워진다");
assert(saved.note === "지워지면 안 되는 메모", "같은 키의 다른 값(note)도 보존된다");
assert(rows.get("household-management")?.tasks?.length === 1, "집안일 데이터는 그대로");
assert(window.document.querySelector("#schedModal").hidden === true, "저장하면 시트가 닫힌다");
assert(text().includes("겨운이 예방접종"), "목록에 새 일정이 보인다");

// 7) 완료 체크
const addCheck = [...window.document.querySelectorAll(".sched-card")].find(card => card.textContent.includes("겨운이 예방접종"));
await click(addCheck.querySelector("[data-sched-check]"));
await tick(40);
const afterCheck = rows.get("kids-schedules").items.find(item => item.title === "겨운이 예방접종");
assert(afterCheck?.done === true, "완료 체크가 저장된다");

// 8) 수정
const editCard = [...window.document.querySelectorAll(".sched-card")].find(card => card.textContent.includes("겨운이 예방접종"));
await click(editCard.querySelector("[data-sched-edit]"));
await tick(20);
assert(window.document.querySelector("#schedFormTitle").textContent === "일정 수정", "수정 시트 제목");
assert(window.document.querySelector("#schedTitle").value === "겨운이 예방접종", "수정 시 현재 값이 채워진다");
assert(window.document.querySelector('[data-sched-kid="겨운"]').classList.contains("on"), "수정 시 아이 선택도 복원");
set("#schedTitle", "겨운이 예방접종(2차)");
set("#schedTime", "11:00");
await submit("#schedForm");
const edited = rows.get("kids-schedules").items.find(item => item.id === added.id);
assert(edited?.title === "겨운이 예방접종(2차)" && edited.time === "11:00", "수정 내용이 저장된다");
assert(edited?.done === true, "수정해도 완료 표시는 유지");
assert(rows.get("kids-schedules").items.length === 5, "수정은 항목을 늘리지 않는다");

// 9) 삭제
const delCard = [...window.document.querySelectorAll(".sched-card")].find(card => card.textContent.includes("겨운이 예방접종(2차)"));
await click(delCard.querySelector("[data-sched-del]"));
await tick(40);
assert(rows.get("kids-schedules").items.length === 4, "삭제가 저장된다");
assert(!rows.get("kids-schedules").items.some(item => item.id === added.id), "지운 항목은 목록에서 빠진다");

// 10) 집안일로 돌아가도 기존 화면 그대로
await click(window.document.querySelector('[data-subtab="house"][data-sub="household"]'));
await tick(60);
assert(text().includes("거실 청소") && text().includes("전체 1개 중 0개 완료"), "집안일 화면이 그대로 살아 있다");

console.log(alerts.length ? "알림: " + alerts.join(" / ") : "알림 0건");
console.log(errors.length ? "오류: " + errors.join(" / ") : "JS 오류 0건");
if (errors.length) process.exitCode = 1;
console.log(process.exitCode ? "일정 테스트 실패" : "일정 테스트 통과");
