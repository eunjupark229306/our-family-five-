// 식단(우리집 공통) / 급식표(기관별) 분리 검증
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
window.confirm = () => false;
global.alert = window.alert;
global.confirm = window.confirm;

const errors = [];
window.addEventListener("error", event => errors.push(String(event.error || event.message)));
process.on("unhandledRejection", reason => errors.push("unhandledRejection: " + reason));

const { rows } = await import("./supabase-stub.js");

// 날짜에 기대지 않도록 오늘 날짜를 그때그때 만든다(예전엔 12-06으로 고정돼 12월 6일에만 통과했다).
const now = new Date();
const MONTH = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
const TODAY = `${MONTH}-${String(now.getDate()).padStart(2, "0")}`;

// 실제 DB 모양 그대로: 오늘은 유치원 달력 키에만 들어 있는 우리집 식단
rows.set(`meal-calendar-kindergarten-${MONTH}`, {
  records: {
    [TODAY]: {
      breakfast: "모닝빵+사과+우유",
      lunch: "잡채밥",
      dinner: "뼈해장국+어묵탕+동태전+떡갈비"
    }
  }
});
rows.set(`meal-kindergarten-${MONTH}`, {
  month: MONTH,
  note: "유치원 메모",
  photo: "data:image/jpeg;base64,AAAA",
  institutionId: "kindergarten"
});
rows.set(`meal-daycare-${MONTH}`, {
  month: MONTH,
  note: "어린이집 메모",
  photo: "data:image/jpeg;base64,BBBB",
  institutionId: "daycare"
});

const before = JSON.parse(JSON.stringify([...rows.keys()]));

await import("./app.bundle.js");
await new Promise(resolve => setTimeout(resolve, 30));

const doc = window.document;
const preview = window.__famPreview;
preview.setSession();

const wait = (ms = 40) => new Promise(resolve => setTimeout(resolve, ms));
const text = () => doc.querySelector("#app").textContent.replace(/\s+/g, " ");
const fail = message => { console.log("✗ " + message); process.exitCode = 1; };
const pass = message => console.log("✓ " + message);
const must = (condition, message) => (condition ? pass(message) : fail(message));

// 1) 식단 탭 — 우리집 식단 + 기관 급식표가 한 화면에 같이 보인다
await preview.openSectionByName("식단 & 급식표");
await wait(80);
let page = text();
must(page.includes("우리집 식단"), "식단 탭에 '우리집 식단' 카드");
must(page.includes("모닝빵+사과+우유") && page.includes("잡채밥") && page.includes("뼈해장국"),
  "유치원 키에 있던 우리집 식단이 오늘 식단으로 보임");
must(page.includes("유치원 급식표") && page.includes("어린이집 급식표"), "기관별 급식표 카드 2개");
must(page.includes("유치원 메모") && page.includes("어린이집 메모"), "기관별 메모가 각각 보임");
must(page.includes("합쳐서 보여주고 있어요"), "예전 기관별 저장을 합쳐 보여준다는 안내");
must(!doc.querySelector("[data-open-calendar]"), "기관 카드에 날짜별 식단 달력 버튼 없음(분리됨)");

// 2) 우리집 식단 달력 — 기관 선택 없이 하나
doc.querySelector("#open-family-calendar").click();
await wait(80);
page = text();
must(page.includes("우리집 식단 달력"), "우리집 식단 달력 화면");
must(doc.querySelector("#meal-breakfast").value === "모닝빵+사과+우유", "달력에 기존 아침 값이 채워짐");
must(doc.querySelector("#meal-lunch").value === "잡채밥", "달력에 기존 점심 값이 채워짐");
must(doc.querySelector(`[data-meal-day='${TODAY}'] .meal-day-mark`).textContent === "●", "오늘 기록 표시");

// 3) 저장하면 공통 키로만 저장되고, 예전 기관별 키는 그대로 남는다
doc.querySelector("#meal-lunch").value = "잡채밥+계란후라이";
doc.querySelector("#save-calendar-meal").click();
await wait(80);
const family = rows.get(`meal-calendar-family-${MONTH}`);
must(family && family.records[TODAY].lunch === "잡채밥+계란후라이", "meal-calendar-family-{월} 로 저장됨");
must(family.records[TODAY].breakfast === "모닝빵+사과+우유" && family.records[TODAY].dinner.includes("뼈해장국"),
  "합쳐진 나머지 값도 함께 보존됨");
const legacyBefore = rows.get(`meal-calendar-kindergarten-${MONTH}`);
must(legacyBefore.records[TODAY].lunch === "잡채밥", "예전 유치원 달력 키는 손대지 않고 그대로");
must(rows.has(`meal-kindergarten-${MONTH}`) && rows.has(`meal-daycare-${MONTH}`), "급식표 사진 키 2개 그대로");

// 4) 다시 식단으로 — 저장한 값이 보이고, 안내 문구는 사라짐
doc.querySelector("#calendar-back").click();
await wait(80);
page = text();
must(page.includes("잡채밥+계란후라이"), "저장한 우리집 식단이 식단 탭에 반영");
must(!page.includes("합쳐서 보여주고 있어요"), "공통 키에 저장된 뒤에는 합쳐 보기 안내가 사라짐");

const after = [...rows.keys()];
must(before.every(key => after.includes(key)), "기존 키 전부 유지");

console.log(errors.length ? "오류: " + errors.join(" / ") : "JS 오류 0건");
if (errors.length) process.exitCode = 1;
