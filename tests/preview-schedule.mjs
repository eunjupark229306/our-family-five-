// 📅 일정 탭(집안일 / 애들일정) 화면을 정적 미리보기 HTML로 만든다(390px 휴대폰 폭 확인용).
import { readFileSync, writeFileSync } from "node:fs";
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

const dayOffset = offset => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const { rows } = await import("./supabase-stub.js");
rows.clear();
rows.set("household-management", {
  tasks: [
    { id: "h1", name: "거실 청소하기", done: false },
    { id: "h2", name: "욕실 물때 닦기", done: true },
    { id: "h3", name: "이불 빨래", done: false }
  ]
});
rows.set("kids-schedules", {
  items: [
    { id: "k1", date: dayOffset(0), time: "16:30", child: "이든", title: "이든 태권도", memo: "도복·실내화 챙기기", done: false, createdAt: "2026-12-08T00:00:00.000Z" },
    { id: "k2", date: dayOffset(1), child: "가온", title: "가온 유치원 소풍", memo: "도시락·물통", done: false, createdAt: "2026-12-08T00:00:00.000Z" },
    { id: "k3", date: dayOffset(2), time: "10:00", child: "겨운", title: "겨운이 예방접종", done: false, createdAt: "2026-12-08T00:00:00.000Z" },
    { id: "k4", date: dayOffset(5), child: "전체", title: "가족 사진관 예약", done: false, createdAt: "2026-12-08T00:00:00.000Z" },
    { id: "k5", date: dayOffset(-3), child: "이든", title: "이든 이비인후과", done: true, createdAt: "2026-12-01T00:00:00.000Z" }
  ]
});
rows.set("shopping-fridge", { shopping: [{ name: "만두", done: false }], fridge: [{ name: "오삼겹" }], freezer: [{ name: "치킨텐더" }] });
rows.set("가족 메모장", { memos: [{ id: "m1", text: "이든 체육복 세탁", createdAt: "2026-12-10T01:00:00.000Z" }] });

await import("./app.bundle.js");
await new Promise(resolve => setTimeout(resolve, 40));

const preview = window.__famPreview;
preview.setSession();

const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");

function page(title, appHtml) {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${css}</style>
<style>
  body { background: #e8e0d5; display: flex; justify-content: center; padding: 0; }
  .phone { width: 390px; overflow: hidden; background: var(--bg); }
  .phone .shell { max-width: none; padding: 12px 14px 30px; }
  .phone .fam-header { position: static; }
</style>
</head>
<body><div class="phone" id="phone">${appHtml}</div></body>
</html>`;
}

// 집안일
await preview.openTab("house", "household");
await new Promise(resolve => setTimeout(resolve, 80));
writeFileSync("/workspace/tmp/schedule-preview/web-household.html",
  page("정가네 일정 · 집안일", window.document.querySelector("#app").innerHTML));

// 애들일정
await preview.openTab("house", "kids");
await new Promise(resolve => setTimeout(resolve, 80));
writeFileSync("/workspace/tmp/schedule-preview/web-preview.html",
  page("정가네 일정 · 애들일정", window.document.querySelector("#app").innerHTML));

console.log("wrote web-household.html / web-preview.html");
process.exit(0);
