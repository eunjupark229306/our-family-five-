// 모든 탭이 오류 없이 열리는지 확인하는 스모크 테스트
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

await import("./app.bundle.js");
await new Promise(resolve => setTimeout(resolve, 20));

const preview = window.__famPreview;
preview.setSession();
await preview.renderHome();
await new Promise(resolve => setTimeout(resolve, 20));

const titles = [...window.document.querySelectorAll(".qtabs [data-nav]")].map(tab => tab.dataset.nav);
const labels = [...window.document.querySelectorAll(".qtabs .qtab-label")].map(node => node.textContent.trim());
console.log("탭:", labels.join(" / "));
if (titles.length !== 6) {
  console.error(`✗ 상단 탭이 6개가 아니다 (${titles.length}개)`);
  process.exitCode = 1;
}
if (labels.join("|") !== "홈|식단|냉장고·장|알뜰|돈관리|집안일") {
  console.error("✗ 탭 이름이 6개 개편안과 다르다: " + labels.join("|"));
  process.exitCode = 1;
}

for (const title of titles) {
  await preview.openSectionByName(title);
  await new Promise(resolve => setTimeout(resolve, 25));
  const headers = window.document.querySelectorAll(".fam-header").length;
  const page = window.document.querySelector("#app").textContent.replace(/\s+/g, " ").slice(0, 30);
  console.log(`- ${title || "홈"}: 헤더 ${headers}개 · "${page}…"`);
  if (title && headers !== 1) process.exitCode = 1;
}

console.log(errors.length ? "오류: " + errors.join(" / ") : "JS 오류 0건");
if (errors.length) process.exitCode = 1;
