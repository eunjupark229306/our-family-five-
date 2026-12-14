// 정가네 가계부 jsdom 검증 — 한 달 예산(1,897,090원) 기준 + 1~12월 월별 보기 + 종목별 예산·잔액.
import { JSDOM } from "jsdom";
import { budget } from "./supabase-stub.js";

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

const alerts = [];
window.alert = message => alerts.push(String(message));
window.confirm = () => true;
global.alert = window.alert;
global.confirm = window.confirm;

const errors = [];
window.addEventListener("error", event => errors.push(String(event.error || event.message)));
process.on("unhandledRejection", reason => errors.push("unhandledRejection: " + reason));

const tick = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms));
const text = () => window.document.querySelector("#app").textContent.replace(/\s+/g, " ");
const click = async element => {
  element.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await tick(60);
};
const monthButton = month =>
  [...window.document.querySelectorAll("[data-budget-month]")]
    .find(button => Number(button.dataset.budgetMonth) === month);

function assert(condition, label) {
  if (!condition) {
    console.error("✗ " + label);
    process.exitCode = 1;
  } else {
    console.log("✓ " + label);
  }
}

const YEAR = new Date().getFullYear();
const date = (month, day) => `${YEAR}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

budget.budget_settings.length = 0;
budget.budget_settings.push({
  family_id: "preview-family",
  budget_year: 2027,
  monthly_budget: 2070000,
  initial_balance: 20144000
});

budget.budget_transactions.length = 0;
budget.budget_transactions.push(
  { id: "t-dec-market", family_id: "preview-family", type: "expense", category: "식비·생필품", title: "마트 장보기", amount: 120000, transaction_date: date(12, 1), is_received: true },
  { id: "t-dec-phone", family_id: "preview-family", type: "expense", category: "통신비", title: "통신비 3회선", amount: 26000, transaction_date: date(12, 3), is_received: true },
  { id: "t-dec-apptech", family_id: "preview-family", type: "income", category: "앱테크", title: "앱테크 정산", amount: 15000, transaction_date: date(12, 2), is_received: true },
  { id: "t-nov-rent", family_id: "preview-family", type: "expense", category: "주거비", title: "아파트 대출", amount: 322000, transaction_date: date(11, 10), is_received: true },
  { id: "t-nov-gift", family_id: "preview-family", type: "income", category: "기프티콘 판매", title: "기프티콘 판매", amount: 8000, transaction_date: date(11, 5), is_received: true },
  { id: "t-oct-insurance", family_id: "preview-family", type: "expense", category: "보험료", title: "실손 보험료", amount: 200000, transaction_date: date(10, 20), is_received: true },
  { id: "t-last-year", family_id: "preview-family", type: "expense", category: "기타", title: "작년 지출", amount: 999999, transaction_date: `${YEAR - 1}-12-15`, is_received: true },
  { id: "t-pending", family_id: "preview-family", type: "income", category: "수당", title: "아동수당", amount: 100000, transaction_date: date(12, 25), expected_date: date(12, 25), is_received: false }
);

await import("./app.bundle.js");
await tick(20);

const preview = window.__famPreview;
preview.setSession();
await preview.openSectionByName("가계부");
await tick(80);

let page = text();

assert(!errors.length, "오류 없이 가계부가 열린다" + (errors.length ? " — " + errors.join(" / ") : ""));
assert(page.includes("정가네 가계부"), "가계부 화면 제목이 보인다");
assert(page.includes("12월 한 달 예산"), "기본 선택이 이번 달(12월)이다");
assert(page.includes("1,897,090원"), "한 달 예산 1,897,090원이 보인다");
assert(page.includes("146,000원"), "12월 쓴 금액 합계가 보인다");
assert(page.includes("1,751,090원"), "12월 남은 예산이 보인다");
assert(page.includes("15,000원"), "12월 들어온 수입이 보인다");
assert(page.includes(`${YEAR}년 총 지출`), "올해 총 지출 줄이 보인다");
assert(page.includes("668,000원"), "올해 총 지출 합계가 1~12월 전체와 맞는다");
assert(page.includes(`${YEAR}년 총 수입`), "올해 총 수입 줄이 보인다");
assert(page.includes("23,000원"), "올해 총 수입 합계가 맞는다");
assert(!page.includes("현재 잔액"), "1년 예산·연 잔액(현재 잔액) 표시가 사라졌다");
assert(!page.includes("초기 생활비"), "초기 잔액(20,144,000원) 표시가 사라졌다");
assert(!page.includes("25,744,000"), "연간 계획 예산(2,574만 원) 표시가 사라졌다");
assert(!page.includes("2,132,000"), "예전 월 예산(2,132,000원)이 남아 있지 않다");
assert(!page.includes("999,999"), "작년 지출은 올해 합계에 섞이지 않는다");

assert(
  budget.budget_settings[0].initial_balance === 0 && budget.budget_settings[0].monthly_budget === 1897090,
  "남아 있던 1년 예산·초기잔액 값이 한 달 예산 1,897,090원·초기잔액 0으로 맞춰진다"
);

// 항목별 지출: 지출이 없는 종목까지 예산·사용·남은 금액이 모두 보인다
assert(page.includes("12월 항목별 지출"), "12월 항목별 지출 카드가 보인다");
["식비·생필품", "의료비", "장난감·준비물", "OTT·구독료", "보험료", "대출금", "관리비·가스", "청약", "교육·보육", "통신비"].forEach(label => {
  assert(page.includes(label), `항목별 지출에 '${label}' 종목이 있다`);
});
assert(page.includes("종목 예산 합계"), "종목 예산 합계 줄이 보인다");
assert(page.includes("536,927원"), "식비·생필품 예산 536,927원이 보인다");
assert(page.includes("303,333원"), "교육·보육 예산 303,333원이 보인다");
assert(page.includes("44,000원"), "OTT·구독료 예산 44,000원이 보인다");
assert(page.includes("416,927원 남음"), "식비·생필품 남은 금액이 보인다");
assert(page.includes("70,000원 남음"), "지출 0원인 의료비도 예산이 남은 것으로 보인다");
assert(page.includes("322,000원"), "대출금 예산 322,000원이 보인다");
assert(page.includes("40,830원") && page.includes("14,830원 남음"), "통신비 예산 40,830원에서 26,000원을 써 14,830원 남음으로 보인다");

const expenseOptions = [...window.document.querySelectorAll("#expenseCategory option")].map(option => option.value);
assert(expenseOptions.includes("의료비"), "지출 항목에 '의료비'가 있다");
assert(
  expenseOptions.indexOf("의료비") === expenseOptions.indexOf("장난감·준비물") + 1,
  "'의료비'는 '장난감·준비물' 다음에 놓인다"
);
assert(expenseOptions.includes("대출금"), "지출 항목에 '대출금'이 있다");
assert(
  expenseOptions.indexOf("대출금") === expenseOptions.indexOf("의료비") + 1,
  "'대출금'은 '의료비' 다음, '비상금 사용' 앞에 놓인다"
);
assert(expenseOptions.includes("청약"), "지출 항목이 '청약'으로 바뀌었다");
assert(expenseOptions.includes("교육비"), "지출 항목에 '교육비'가 있다");
assert(
  expenseOptions.indexOf("교육비") === expenseOptions.indexOf("보육료") + 1,
  "'교육비'는 '보육료' 다음, '장난감·준비물' 앞에 놓인다"
);
assert(!expenseOptions.includes("어린이집 추가납부"), "지출 항목에서 '어린이집 추가납부'가 빠졌다");
assert(expenseOptions.includes("구매평"), "지출 항목에 '구매평'이 있다");
assert(
  expenseOptions.indexOf("구매평") === expenseOptions.indexOf("비상금 사용") + 1,
  "'구매평'은 '비상금 사용' 다음, '기타' 앞에 놓인다"
);
assert(expenseOptions.includes("보육료"), "'보육료'는 그대로 남아 있다");

// 수입 카드를 누르면 입력 폼이 아니라 수익 목록으로 바로 보인다
const incomeFigure = window.document.querySelector("[data-income-list]");
const incomeHistory = window.document.querySelector("#incomeHistory");
assert(!!incomeFigure, "수입 카드(12월 들어온 수입)가 눌러지는 버튼이다");
assert(!!incomeFigure && incomeFigure.textContent.includes("목록 보기"), "수입 카드에 '목록 보기' 안내가 있다");
assert(!!incomeHistory, "수입 내역 카드에 id=incomeHistory가 있다");
assert(!!incomeHistory && incomeHistory.textContent.includes("12월 수입 내역"), "수입 내역 카드가 12월 수입 내역을 보여 준다");
assert(!!incomeHistory && incomeHistory.textContent.includes("1건"), "수입 내역 카드에 건수가 보인다");
assert(!!incomeHistory && incomeHistory.textContent.includes("앱테크 정산"), "수입 내역 카드에 실제 수입 항목이 보인다");
assert(!!incomeHistory && !!incomeHistory.querySelector("[data-income-add]"), "수입 내역 카드에 '+ 수익 추가' 버튼이 있다");
await click(incomeFigure);
assert(incomeHistory.classList.contains("is-focus"), "수입 카드를 누르면 수익 목록 카드가 강조되며 그 자리로 이동한다");
const incomeAddButton = incomeHistory.querySelector("[data-income-add]");
await click(incomeAddButton);
const incomeForm = window.document.querySelector("#incomeForm");
assert(!!incomeForm && incomeForm.closest("details").open === true, "'+ 수익 추가'를 누르면 수입 입력 폼이 열린다");
assert(window.document.activeElement && window.document.activeElement.id === "incomeTitle", "수입 입력 폼의 내용 칸으로 커서가 간다");

const chips = window.document.querySelectorAll("[data-budget-month]");
assert(chips.length === 12, "1월~12월 버튼이 12개 있다");
assert(chips[0].textContent.trim() === "1월" && chips[11].textContent.trim() === "12월", "월 버튼 이름이 1월~12월이다");
assert([...chips].find(chip => chip.classList.contains("on"))?.dataset.budgetMonth === "12", "이번 달(12월)이 선택 상태로 표시된다");

// 11월로 이동
await click(monthButton(11));
page = text();

assert(page.includes("11월 한 달 예산"), "11월 버튼을 누르면 11월 예산 카드로 바뀐다");
assert(page.includes("322,000원"), "11월 쓴 금액(322,000원)이 보인다");
assert(page.includes("1,575,090원"), "11월 남은 예산이 보인다");
assert(page.includes("예산 밖 지출"), "예산에 없는 주거비는 예산 밖 지출로 보인다");
assert(page.includes("아파트 대출"), "11월 지출 내역이 보인다");
assert(!page.includes("마트 장보기"), "다른 달(12월) 지출은 보이지 않는다");
assert(monthButton(11).classList.contains("on"), "11월 버튼이 선택 상태로 바뀐다");
assert(window.document.querySelector("#expenseDate")?.value === date(11, 1), "11월 화면의 지출일 기본값은 11월 1일이다");
assert(window.document.querySelector("#expenseDate")?.getAttribute("max") === date(11, 30), "11월 지출일은 11월 30일까지만 고를 수 있다");

// 11월에 지출 추가 → 그 달 내역과 합계, 올해 총 지출에 바로 반영
window.document.querySelector("#expenseCategory").value = "식비·생필품";
window.document.querySelector("#expenseTitle").value = "이마트 장보기";
window.document.querySelector("#expenseAmount").value = "50000";
window.document.querySelector("#expenseDate").value = date(11, 20);
window.document.querySelector("#expenseForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
await tick(90);

page = text();
const saved = budget.budget_transactions.find(item => item.title === "이마트 장보기");
assert(!!saved, "추가한 지출이 저장된다");
assert(saved && saved.transaction_date === date(11, 20), "선택한 달(11월) 날짜로 저장된다");
assert(page.includes("372,000원"), "11월 쓴 금액이 새 지출까지 더해 다시 계산된다");
assert(page.includes("1,525,090원"), "11월 남은 예산도 새 지출만큼 줄어든다");
assert(page.includes("718,000원"), "올해 총 지출에도 새 지출이 반영된다");

// ✏️ 연필: 이름·금액 고치기
const expenseItem = [...window.document.querySelectorAll(".budget-item")]
  .find(item => item.textContent.includes("이마트 장보기"));
const pencil = expenseItem && expenseItem.querySelector("[data-edit-expense]");
assert(!!pencil, "지출 내역에 연필(수정) 버튼이 있다");
assert(!!expenseItem.querySelector("[data-delete-expense]"), "연필 옆에 삭제 버튼이 그대로 있다");
const editTargetId = pencil.dataset.editExpense;
await click(pencil);
assert(window.document.querySelector("#expenseTitle").value === "이마트 장보기", "연필을 누르면 지출 폼이 현재 이름으로 채워진다");
assert(Number(window.document.querySelector("#expenseAmount").value) === 50000, "금액도 현재 값으로 채워진다");
assert(window.document.querySelector("#expenseCategory").value === "식비·생필품", "항목도 현재 값으로 채워진다");
assert(window.document.querySelector("#expenseDate").value === date(11, 20), "결제일도 현재 값으로 채워진다");
assert(window.document.querySelector("#expenseForm") !== null, "폼이 열려 있다");
assert(!window.document.querySelector("#expenseForm .budget-edit-note").hidden, "수정 중이라는 안내가 보인다");
assert(window.document.querySelector("#expenseForm button[type='submit']").textContent.includes("수정"), "저장 버튼이 '수정 저장'으로 바뀐다");

window.document.querySelector("#expenseTitle").value = "이마트 장보기(수정)";
window.document.querySelector("#expenseAmount").value = "60000";
window.document.querySelector("#expenseForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
await tick(90);

const edited = budget.budget_transactions.find(item => String(item.id) === String(editTargetId));
assert(!!edited && edited.title === "이마트 장보기(수정)", "고친 이름이 같은 내역에 반영된다");
assert(edited && Number(edited.amount) === 60000, "고친 금액이 같은 내역에 반영된다");
assert(budget.budget_transactions.length === 9, "수정은 내역을 늘리지 않는다");
page = text();
assert(page.includes("이마트 장보기(수정)"), "바뀐 이름이 목록에 보인다");
assert(page.includes("382,000원"), "11월 쓴 금액이 고친 금액으로 다시 계산된다");
assert(page.includes("1,515,090원"), "11월 남은 예산도 고친 금액으로 다시 계산된다");
assert(page.includes("728,000원"), "올해 총 지출도 같이 갱신된다");

// ✏️ 연필: 수입 이름 고치기
const incomeItem = [...window.document.querySelectorAll(".budget-item")]
  .find(item => item.textContent.includes("기프티콘 판매") && item.querySelector("[data-edit-income]"));
const incomePencil = incomeItem && incomeItem.querySelector("[data-edit-income]");
assert(!!incomePencil, "수입 내역에도 연필(수정) 버튼이 있다");
await click(incomePencil);
assert(window.document.querySelector("#incomeTitle").value === "기프티콘 판매", "수입 폼도 현재 이름으로 채워진다");
assert(Number(window.document.querySelector("#incomeAmount").value) === 8000, "수입 금액도 채워진다");
window.document.querySelector("#incomeTitle").value = "기프티콘 판매(11월)";
window.document.querySelector("#incomeForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
await tick(90);
const editedIncome = budget.budget_transactions.find(item => item.title === "기프티콘 판매(11월)");
assert(!!editedIncome, "고친 수입 이름이 저장된다");
assert(editedIncome && editedIncome.is_received === true, "수입의 입금 상태는 그대로 남는다");
page = text();
assert(page.includes("기프티콘 판매(11월)"), "바뀐 수입 이름이 보인다");
assert(page.includes("382,000원") && page.includes("728,000원"), "수입 수정은 지출 합계를 건드리지 않는다");

// 1월처럼 비어 있는 달
await click(monthButton(1));
page = text();
assert(page.includes("1월 한 달 예산"), "1월 버튼도 1월 화면으로 열린다");
assert(page.includes("아직 등록된 지출이 없어"), "내역이 없는 달은 빈 상태를 보여 준다");
assert(page.includes("728,000원"), "다른 달로 옮겨도 올해 총 지출은 그대로다");

// 지출 삭제
await click(monthButton(12));
const deleteButton = [...window.document.querySelectorAll("[data-delete-expense]")]
  .find(button => button.closest(".budget-item").textContent.includes("마트 장보기"));
await click(deleteButton);
await tick(120);
page = text();
assert(!page.includes("마트 장보기"), "삭제한 12월 지출이 목록에서 빠진다");
assert(page.includes("12월 쓴 금액 26,000원"), "남은 12월 지출로 합계를 다시 계산한다");
assert(page.includes("608,000원"), "삭제한 지출이 올해 총 지출에서도 빠진다");

// 초과 지출: 의료비 150,000원을 넣으면 80,000원 초과 배지가 보인다
window.document.querySelector("#expenseCategory").value = "의료비";
window.document.querySelector("#expenseTitle").value = "아이들 병원비";
window.document.querySelector("#expenseAmount").value = "150000";
window.document.querySelector("#expenseDate").value = date(12, 5);
window.document.querySelector("#expenseForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
await tick(90);
page = text();
assert(page.includes("150,000원 / 70,000원"), "의료비 사용·예산 금액이 나란히 보인다");
assert(page.includes("80,000원 초과"), "예산을 넘긴 종목은 초과 금액으로 표시된다");

// ✏️ 들어올 수입(예정)도 연필로 고친다
const pendingItem = [...window.document.querySelectorAll(".budget-item")]
  .find(item => item.textContent.includes("아동수당") && item.querySelector("[data-edit-income]"));
const pendingPencil = pendingItem && pendingItem.querySelector("[data-edit-income]");
assert(!!pendingPencil, "들어올 수입에도 연필(수정) 버튼이 있다");
await click(pendingPencil);
assert(window.document.querySelector("#incomeCategory").value === "수당", "목록에 없던 '수당' 항목도 그대로 채워진다");
assert(window.document.querySelector("#incomeTitle").value === "아동수당", "예정 수입 이름이 채워진다");
window.document.querySelector("#incomeTitle").value = "아동수당(12월)";
window.document.querySelector("#incomeForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
await tick(90);
const pendingEdited = budget.budget_transactions.find(item => item.title === "아동수당(12월)");
assert(!!pendingEdited && pendingEdited.is_received === false, "예정 수입은 입금 전 상태로 남는다");
assert(pendingEdited && pendingEdited.expected_date === date(12, 25), "예정일도 그대로 유지된다");

// 설정 행에 지난 값(1,771,333원)이 남아 있으면 새 한 달 예산으로 고진다
budget.budget_settings.length = 0;
budget.budget_settings.push({
  family_id: "preview-family",
  budget_year: YEAR,
  monthly_budget: 1771333,
  initial_balance: 0
});
await preview.openSectionByName("가계부");
await tick(80);
page = text();
assert(page.includes("1,897,090원"), "설정 행이 1,771,333원이어도 화면은 1,897,090원이다");
assert(
  budget.budget_settings[0].monthly_budget === 1897090,
  "지난 값 1,771,333원이 1,897,090원으로 자동 보정된다"
);

// 설정 행이 없는 경우: 한 달 예산은 1,897,090원으로 보이고, 설정 행을 한 번 만들어 둔다
budget.budget_settings.length = 0;
await preview.openSectionByName("가계부");
await tick(80);
page = text();
assert(page.includes("1,897,090원"), "설정 행이 없어도 한 달 예산은 1,897,090원으로 보인다");
assert(
  budget.budget_settings.length === 1 &&
  budget.budget_settings[0].monthly_budget === 1897090 &&
  budget.budget_settings[0].initial_balance === 0,
  "설정 행을 한 달 예산 1,897,090원·초기잔액 0으로 만들어 둔다"
);

if (errors.length) {
  console.error("페이지 오류:", errors.join("\n"));
  process.exitCode = 1;
}

console.log(process.exitCode ? "\n가계부 테스트 실패" : "\n가계부 테스트 통과");
