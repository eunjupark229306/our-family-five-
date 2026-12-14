// 정가네 웹 가계부의 '☑️ 실청구 정산' 버튼 화면을 실제 12월 데이터로 렌더해 정적 미리보기 HTML로 만든다.
import { readFileSync, writeFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { budget } from "./supabase-stub.js";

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

const live = JSON.parse(readFileSync("../budget-live-1214.json", "utf8"));
budget.budget_settings.length = 0;
budget.budget_settings.push(Object.assign({}, live.settings || {}, { family_id: "preview-family" }));
budget.budget_transactions.length = 0;
(live.transactions || []).forEach(row => {
  budget.budget_transactions.push(Object.assign({}, row, { family_id: "preview-family" }));
});

await import("./app.bundle.js");
await new Promise(resolve => setTimeout(resolve, 40));

const preview = window.__famPreview;
preview.setSession();
await preview.openSectionByName("가계부");
await new Promise(resolve => setTimeout(resolve, 120));

// 지출 내역을 '전체 보기'로 펼쳐 정산 버튼이 다 보이게 한다.
const more = window.document.querySelector('[data-budget-more="expense"]');
if (more) {
  more.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 60));
}

const appHtml = window.document.querySelector("#app").innerHTML;
const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");

const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>정가네 가계부 실청구 정산 미리보기</title>
<style>${css}</style>
<style>
  body { background: #e8e0d5; display: flex; justify-content: center; padding: 16px 0 24px; }
  .phone { width: 390px; overflow: hidden; border-radius: 24px; background: var(--bg);
    box-shadow: 0 18px 50px rgba(90, 60, 35, 0.28); }
  .phone .shell { max-width: none; padding: 12px 14px 30px; }
  .phone .fam-header { position: static; }
</style>
</head>
<body>
<div class="phone" id="phone">${appHtml}</div>
</body>
</html>`;

writeFileSync(new URL("../../../.tools/web-settle-preview.html", import.meta.url), html);
console.log("wrote .tools/web-settle-preview.html · settle buttons:",
  window.document.querySelectorAll("[data-settle-expense]").length);
