// 실제 앱 코드로 쿠폰 화면을 렌더해서, 배포된 CSS를 입힌 정적 미리보기 HTML을 만든다.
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

const payload = JSON.parse(readFileSync("../jeongga-coupons/coupons-write.json", "utf8")).p_value;
const { rows } = await import("./supabase-stub.js");
rows.set("coupons-v1", payload);

await import("./app.bundle.js");
await new Promise(resolve => setTimeout(resolve, 30));

const preview = window.__famPreview;
preview.setSession();
await preview.openSectionByName("쿠폰 목록");
await new Promise(resolve => setTimeout(resolve, 60));

const appHtml = window.document.querySelector("#app").innerHTML;
const cssFile = process.argv[2];
const css = readFileSync(cssFile, "utf8");

const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>정가네 쿠폰 탭 미리보기</title>
<style>${css}</style>
<style>
  body { background: #e8e0d5; display: flex; justify-content: center; padding: 16px 0 24px; }
  .phone { width: 390px; overflow: hidden; border-radius: 30px; background: var(--bg);
    box-shadow: 0 18px 50px rgba(90, 60, 35, 0.28); }
  .phone .shell { max-width: none; padding: 12px 14px 30px; }
  .phone .fam-header { position: static; }
</style>
</head>
<body>
<div class="phone" id="phone">${appHtml}</div>
<script>
  // 실제 앱과 같게 활성 탭이 탭 바 가운데로 오게 맞춘다
  const strip = document.querySelector('.qtabs');
  const active = strip && strip.querySelector('.qtab.on');
  if (strip && active) {
    const stripBox = strip.getBoundingClientRect();
    const activeBox = active.getBoundingClientRect();
    strip.scrollLeft += activeBox.left - stripBox.left - (strip.clientWidth - activeBox.width) / 2;
  }
</script>
</body>
</html>`;

writeFileSync("../jeongga-coupons/preview-coupons.html", html);
console.log("wrote preview-coupons.html", html.length, "bytes");
