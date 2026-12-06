// 정가네 쿠폰 탭 jsdom 검증 — 실제 앱 코드를 Supabase 스텁으로 돌린다.
import { JSDOM } from "jsdom";
import { rows, hiddenKeys, blockedKeys } from "./supabase-stub.js";

const dom = new JSDOM("<!doctype html><html><body><div id=\"app\"></div></body></html>", {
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
global.confirm = window.confirm;
global.alert = window.alert;

const alerts = [];
window.alert = message => alerts.push(String(message));
let confirmAnswer = true;
window.confirm = () => confirmAnswer;
global.confirm = window.confirm;

const errors = [];
window.addEventListener("error", event => errors.push(String(event.error || event.message)));

const tick = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
const text = () => window.document.querySelector("#app").textContent.replace(/\s+/g, " ");
const click = async element => {
  element.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await tick(10);
};

function assert(condition, label) {
  if (!condition) {
    console.error("✗ " + label);
    process.exitCode = 1;
  } else {
    console.log("✓ " + label);
  }
}

// 날짜가 흘러도 D-day 기대값이 흔들리지 않도록 오늘을 기준으로 날짜를 잡는다.
const dateIn = days => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const COUPONS = [
  {
    id: "cpn-gs25",
    type: "offline",
    brand: "GS25",
    title: "GS ALL 멤버십 연결하면 GS25 50% 할인",
    benefit: "50% 할인",
    benefitCap: "최대 3,000원",
    minSpend: "5,000원",
    expiresAt: dateIn(17),
    startsAt: "",
    uses: "1번",
    condition: "토스 앱에서 GS ALL 멤버십 연동 후 GS25 토스페이 이벤트 매장에서 페이스페이(계좌/토스페이머니) 결제 (만 17세 이상)",
    memo: "",
    used: false,
    usedAt: null,
    createdAt: "2026-12-03T02:00:00.000Z",
    updatedAt: "2026-12-03T02:00:00.000Z"
  },
  {
    id: "cpn-hansot",
    type: "event",
    brand: "한솥도시락",
    title: "단 3일! 한솥도시락 50% 할인",
    benefit: "50% 즉시 할인 (최대 3,000원)",
    benefitCap: "",
    minSpend: "5,000원",
    startsAt: dateIn(-3),
    expiresAt: dateIn(2),
    uses: "1인 1회",
    condition: "당근머니/포인트로 5,000원 이상 현장결제 시 50% 즉시 할인",
    memo: "",
    used: false,
    usedAt: null,
    createdAt: "2026-12-03T02:05:00.000Z",
    updatedAt: "2026-12-03T02:05:00.000Z"
  },
  {
    id: "cpn-coupang",
    type: "online",
    brand: "쿠팡",
    title: "첫 구매 3,000원 할인",
    benefit: "3,000원 할인",
    benefitCap: "",
    minSpend: "10,000원",
    startsAt: "",
    expiresAt: dateIn(56),
    uses: "1번",
    condition: "",
    memo: "",
    used: false,
    usedAt: null,
    createdAt: "2026-12-03T02:06:00.000Z",
    updatedAt: "2026-12-03T02:06:00.000Z"
  },
  {
    id: "cpn-old",
    type: "offline",
    brand: "이마트",
    title: "지난 달 2,000원 할인",
    benefit: "2,000원 할인",
    benefitCap: "",
    minSpend: "",
    startsAt: "",
    expiresAt: dateIn(-1),
    uses: "1번",
    condition: "",
    memo: "",
    used: false,
    usedAt: null,
    createdAt: "2026-11-20T02:06:00.000Z",
    updatedAt: "2026-11-20T02:06:00.000Z"
  }
];

// 1) 빈 상태
rows.clear();
await import("./app.bundle.js");
await tick(20);

const preview = window.__famPreview;
assert(Boolean(preview), "개발 프리뷰 손잡이가 있다");
preview.setSession();
await preview.openSectionByName("쿠폰 목록");
await tick(30);

assert(window.document.querySelector('[data-page="coupons"]') !== null, "쿠폰 화면이 렌더된다");
assert(window.document.querySelectorAll(".fam-header").length === 1, "헤더는 정확히 1개");
assert(window.document.querySelector(".qtab.on").textContent.includes("알뜰"), "상단 탭에서 알뜰이 활성");
assert(window.document.querySelectorAll(".qtabs [data-nav]").length === 6, "빠른 이동 탭 6개");
assert(window.document.querySelector(".subnav .subnav-btn.on").textContent.includes("쿠폰함"), "하위 칩에서 쿠폰함이 활성");
assert(!text().includes("성장"), "성장 탭이 사라졌다");
assert(text().includes("아직 담아 둔 쿠폰이 없어요"), "빈 상태 문구");
assert(text().includes("전체 0개"), "전체 0개 표시");

const filterLabels = [...window.document.querySelectorAll("[data-coupon-filter]")].map(button => button.textContent.trim());
console.log("  필터:", filterLabels.join(" | "));
assert(filterLabels.length === 4, "필터 4개(전체·오프라인·온라인·행사)");

// 2) + 쿠폰 추가 → 저장
await click(window.document.querySelector("#couponAdd"));
await tick(10);
const modal = window.document.querySelector("#couponModal");
assert(modal && !modal.hidden, "쿠폰 추가 시트가 열린다");
assert(window.document.querySelectorAll("#couponType option").length === 3, "구분 선택지 3개");

const set = (selector, value) => {
  const field = window.document.querySelector(selector);
  field.value = value;
  field.dispatchEvent(new window.Event("input", { bubbles: true }));
};
set("#couponType", "event");
set("#couponBrand", "버거킹");
set("#couponTitle", "와퍼 2,000원 할인");
set("#couponBenefit", "2,000원 할인");
set("#couponMinSpend", "8,000원");
set("#couponStarts", dateIn(-3));
set("#couponExpires", dateIn(7));
set("#couponUses", "1인 1회");
set("#couponCondition", "앱 쿠폰함에서 받은 뒤 매장 결제 시 사용");

window.document.querySelector("#couponForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
await tick(40);

const saved = rows.get("coupons-v1");
assert(saved && saved.coupons.length === 1, "추가한 쿠폰이 저장된다");
assert(saved.coupons[0].type === "event", "구분이 event로 저장된다");
assert(saved.coupons[0].startsAt === dateIn(-3), "시작일이 저장된다");
assert(window.document.querySelector("#couponModal").hidden, "저장 후 시트가 닫힌다");
assert(text().includes("버거킹"), "추가한 쿠폰이 화면에 보인다");
assert(text().includes("🎉 행사"), "추가한 행사 쿠폰에 행사 배지가 붙는다");
assert(text().includes("D-7"), "D-7 배지 계산");

// 3) 4건 세팅 후 정렬·필터·그룹 확인
rows.set("coupons-v1", { coupons: COUPONS });
await preview.openSectionByName("쿠폰 목록");
await tick(30);

const titles = [...window.document.querySelectorAll(".coupon-title")].map(node => node.textContent.trim());
console.log("  카드 순서:", titles.join(" → "));
assert(titles[0].startsWith("단 3일"), "마감 임박(한솥 D-2)이 맨 위");
assert(titles[1].startsWith("GS ALL"), "그다음 GS25(D-17)");
assert(titles[2].startsWith("첫 구매"), "그다음 쿠팡(2027-01)");
assert(titles[3].startsWith("지난 달"), "만료 쿠폰은 맨 아래");
assert(window.document.querySelectorAll(".coupon-group").length === 2, "사용 가능/완료 두 묶음");
assert(window.document.querySelector(".coupon-group.closed").textContent.includes("이마트"), "만료 쿠폰은 완료 묶음에");
assert(text().includes("사용 가능 3개"), "사용 가능 3개 요약");

// 행사 필터
await click(window.document.querySelector('[data-coupon-filter="event"]'));
await tick(10);
assert(window.document.querySelectorAll(".coupon-card").length === 1, "행사 필터에 1건");
assert(text().includes("진행 중인 행사"), "행사 필터 그룹명");
assert(!text().includes("GS25"), "행사 필터에서 오프라인 쿠폰은 숨김");

await click(window.document.querySelector('[data-coupon-filter="offline"]'));
await tick(10);
assert(window.document.querySelectorAll(".coupon-card").length === 2, "오프라인 필터 2건(GS25·이마트)");

await click(window.document.querySelector('[data-coupon-filter="online"]'));
await tick(10);
assert(window.document.querySelectorAll(".coupon-card").length === 1, "온라인 필터 1건");

await click(window.document.querySelector('[data-coupon-filter="all"]'));
await tick(10);
assert(window.document.querySelectorAll(".coupon-card").length === 4, "전체 4건");

// 4) 사용 완료 토글
const gsCard = [...window.document.querySelectorAll(".coupon-card")].find(card => card.textContent.includes("GS25"));
const usedBox = gsCard.querySelector("[data-coupon-used]");
usedBox.checked = true;
usedBox.dispatchEvent(new window.Event("change", { bubbles: true }));
await tick(40);
const afterUsed = rows.get("coupons-v1").coupons.find(coupon => coupon.id === "cpn-gs25");
assert(afterUsed.used === true, "사용 완료가 저장된다");
assert(Boolean(afterUsed.usedAt), "사용 시각이 기록된다");
const gsAfter = [...window.document.querySelectorAll(".coupon-card")].find(card => card.textContent.includes("GS25"));
assert(gsAfter.closest(".coupon-group").classList.contains("closed"), "사용 완료 쿠폰은 아래 묶음으로 이동");

// 5) 수정
const editButton = [...window.document.querySelectorAll("[data-coupon-edit]")].find(button => button.dataset.couponEdit === "cpn-gs25");
await click(editButton);
assert(!window.document.querySelector("#couponModal").hidden, "수정 시트가 열린다");
assert(window.document.querySelector("#couponTitle").value.includes("GS ALL"), "수정 시 기존 값이 채워진다");
set("#couponTitle", "GS ALL 멤버십 연결하면 GS25 50% 할인 (12/20까지)");
set("#couponExpires", "2026-12-25");
window.document.querySelector("#couponForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
await tick(40);
const edited = rows.get("coupons-v1").coupons.find(coupon => coupon.id === "cpn-gs25");
assert(edited.title.includes("12/20까지") && edited.expiresAt === "2026-12-25", "수정 내용이 저장된다");
assert(rows.get("coupons-v1").coupons.length === 4, "수정은 새 항목을 만들지 않는다");

// 6) 삭제
confirmAnswer = true;
const delButton = window.document.querySelector('[data-coupon-del="cpn-coupang"]');
await click(delButton);
await tick(40);
assert(rows.get("coupons-v1").coupons.length === 3, "삭제가 저장된다");
assert(!text().includes("첫 구매"), "삭제한 카드가 사라진다");

// 7) 다른 탭으로 이동해도 성장 화면이 없다
await click(window.document.querySelector('[data-nav="home"]'));
await tick(20);
assert(window.document.querySelector('[data-page="home"]') !== null, "쿠폰 탭에서 홈으로 돌아간다");

// 8) coupons-v1이 이 계정에 안 보일 때(RLS) → 예비 키에서 읽는다
hiddenKeys.add("coupons-v1");
blockedKeys.add("coupons-v1");
rows.clear();
rows.set("coupons-v1", { coupons: COUPONS });
rows.set("장보기 / 냉장고 재료", { note: "우유", coupons: COUPONS.slice(0, 2) });
alerts.length = 0;

await preview.openSectionByName("쿠폰 목록");
await tick(30);
assert(text().includes("전체 2개"), "예비 키의 쿠폰 2건을 읽어 온다");
assert(!text().includes("아직 담아 둔 쿠폰이 없어요"), "예비 키를 읽으면 빈 화면이 아니다");
assert(alerts.length === 0, "쿠폰을 불러올 때 알림이 뜨지 않는다");

// 9) 예비 키에서 바로 저장 (추가·수정·삭제·사용 완료)
await click(window.document.querySelector("#couponAdd"));
set("#couponType", "online");
set("#couponBrand", "컬리");
set("#couponTitle", "첫 주문 5,000원 할인");
set("#couponExpires", "2026-12-31");
window.document.querySelector("#couponForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
await tick(60);

let fb = rows.get("장보기 / 냉장고 재료");
assert(fb.coupons.length === 3, "추가한 쿠폰이 예비 키에 저장된다");
assert(fb.coupons[0].brand === "컬리", "예비 키에 새 쿠폰이 맨 앞에 들어간다");
assert(fb.note === "우유", "예비 키의 기존 note를 지우지 않는다");
assert(rows.get("coupons-v1").coupons.length === COUPONS.length, "잠긴 coupons-v1은 건드리지 않는다");
assert(alerts.length === 0, "예비 키 저장은 조용히 성공한다");
assert(text().includes("컬리"), "저장한 쿠폰이 화면에 보인다");

const fbEdit = window.document.querySelector('[data-coupon-edit="cpn-gs25"]');
await click(fbEdit);
set("#couponTitle", "GS25 50% 할인 (수정)");
window.document.querySelector("#couponForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
await tick(60);
fb = rows.get("장보기 / 냉장고 재료");
assert(fb.coupons.find(c => c.id === "cpn-gs25").title.includes("수정"), "수정도 예비 키에 저장된다");

const fbDel = window.document.querySelector('[data-coupon-del="cpn-hansot"]');
confirmAnswer = true;
await click(fbDel);
await tick(60);
fb = rows.get("장보기 / 냉장고 재료");
assert(fb.coupons.length === 2, "삭제도 예비 키에 저장된다");
assert(fb.note === "우유", "삭제 뒤에도 note가 남는다");
assert(alerts.length === 0, "예비 키 작업 전체에서 알림이 없다");

// 10) coupons-v1 저장이 막혔을 때 → 알림 없이 조용히 예비 키로 넘어가 저장한다
hiddenKeys.clear();
blockedKeys.clear();
rows.clear();
rows.set("장보기 / 냉장고 재료", { note: "우유" });
blockedKeys.add("coupons-v1");
alerts.length = 0;

await preview.openSectionByName("쿠폰 목록");
await tick(30);
assert(text().includes("아직 담아 둔 쿠폰이 없어요"), "빈 상태로 시작");

await click(window.document.querySelector("#couponAdd"));
set("#couponType", "offline");
set("#couponBrand", "이마트");
set("#couponTitle", "1만원 이상 2,000원 할인");
set("#couponExpires", "2026-12-24");
window.document.querySelector("#couponForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
await tick(60);

assert(alerts.length === 0, "coupons-v1 저장 실패 알림이 뜨지 않는다");
const fb2 = rows.get("장보기 / 냉장고 재료");
assert(fb2 && fb2.coupons.length === 1, "막힌 키 대신 예비 키에 저장된다");
assert(fb2.note === "우유", "fallback 저장 때도 note를 보존한다");
assert(!rows.has("coupons-v1"), "막힌 coupons-v1에는 쓰지 않는다");
assert(text().includes("이마트"), "저장한 쿠폰이 화면에 보인다");

// 11) fallback으로 넘어간 뒤에는 다음 작업도 예비 키로 간다
const fb3Del = window.document.querySelector('[data-coupon-del]');
if (fb3Del) {
  rows.set("coupons-v1", { coupons: COUPONS });
  blockedKeys.delete("coupons-v1");
  hiddenKeys.add("coupons-v1");
  await click(fb3Del);
  await tick(60);
  assert(rows.get("장보기 / 냉장고 재료").coupons.length === 0, "이후 삭제도 예비 키에서 처리된다");
}

hiddenKeys.clear();
blockedKeys.clear();

console.log("  알림:", alerts.length ? alerts.join(" / ") : "(없음)");
assert(errors.length === 0, "JS 오류 0건" + (errors.length ? ": " + errors.join(" / ") : ""));

console.log(process.exitCode ? "\n검증 실패" : "\n검증 통과");
