import { createClient } from "@supabase/supabase-js";
import brothersImage from "./assets/brothers.png";
import "./style.css";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const app = document.querySelector("#app");
let currentUser = null;
let currentFamilyId = null;


const sections = [
  ["🍚", "식단 & 급식표", "이번 달 식단과 급식표"],
  ["🛒", "장보기 / 냉장고 재료", "재료와 장보기 목록"],
  ["🎫", "쿠폰 목록", "내가 가진 할인쿠폰"],
  ["🔥", "핫딜정리", "우리 가족 알뜰 쇼핑 기록"],
  ["💳", "카드/멤버십", "카드 혜택과 멤버십 관리"],
  ["💰", "가계부", "가족의 수입과 지출"],
  ["🏡", "집안 관리", "우리 집 할 일과 관리"]
];

// 상단 빠른 이동 탭 — 6개 큰 탭. 한 탭 안의 화면은 subNav로 한 번 더 나눈다.
const navItems = [
  { key: "home", icon: "🏠", label: "홈", sub: "우리집 다섯식구" },
  { key: "meal", icon: "🍚", label: "식단", sub: "우리집 식단 · 기관 급식표" },
  { key: "kitchen", icon: "🧊", label: "냉장고·장", sub: "냉장실 · 냉동실 · 장보기" },
  { key: "savings", icon: "🔥", label: "알뜰", sub: "쿠폰 · 마트행사 · 핫딜" },
  { key: "money", icon: "💰", label: "돈관리", sub: "가계부 · 카드" },
  { key: "house", icon: "📅", label: "일정", sub: "집안일 · 애들일정" }
];

// 탭 안에서 마지막으로 보던 하위 화면을 기억해 둔다.
const tabSubs = { kitchen: "fridge", savings: "coupons", money: "budget", house: "household" };

// 하위 화면 칩 (이모지, 이름)
const subNavItems = {
  kitchen: [["fridge", "🧊", "냉장실"], ["freezer", "❄️", "냉동실"], ["shopping", "🛒", "장보기"]],
  savings: [["coupons", "🎫", "쿠폰함"], ["events", "🏪", "마트행사"], ["deals", "🔥", "핫딜기록"]],
  money: [["budget", "💰", "가계부"], ["cards", "💳", "카드"]],
  house: [["household", "🧹", "집안일"], ["kids", "🧒", "애들일정"]]
};

function navItem(key) {
  return navItems.find(item => item.key === key) || null;
}

// 한 탭 안에서 오가는 하위 화면 칩 줄
function subNav(activeKey, current) {
  const items = subNavItems[activeKey];
  if (!items) return "";

  return `
    <nav class="subnav" aria-label="하위 화면">
      ${items.map(([key, icon, label]) => `
        <button type="button" class="subnav-btn${key === current ? " on" : ""}"
          data-subtab="${esc(activeKey)}" data-sub="${esc(key)}"
          ${key === current ? 'aria-current="true"' : ""}>
          <span class="subnav-ic" aria-hidden="true">${icon}</span><span>${label}</span>
        </button>`).join("")}
    </nav>`;
}

// 비서실 스타일 헤더 + 빠른 이동 탭 바
function appHeader(activeKey = "home", subtitle = "") {
  const current = navItems.find(item => item.key === activeKey) || null;

  return `
    <header class="fam-header">
      <div class="fh-row">
        <div class="fh-logo" aria-hidden="true">🏡</div>
        <div class="fh-brand">
          <strong>정가네</strong>
          <small>${esc(subtitle || current?.sub || "우리집 다섯식구")}</small>
        </div>
        <button type="button" class="fh-logout" data-logout>로그아웃</button>
      </div>
      <nav class="qtabs" aria-label="빠른 이동">
        ${navItems.map(item => `
          <button type="button" class="qtab${current && item.key === current.key ? " on" : ""}"
            data-nav="${esc(item.key)}"
            ${current && item.key === current.key ? 'aria-current="page"' : ""}>
            <span class="qtab-ic" aria-hidden="true">${item.icon}</span>
            <span class="qtab-label">${item.label}</span>
          </button>
        `).join("")}
      </nav>
    </header>`;
}

// 헤더 · 탭 바는 모든 화면에서 같은 자리(앱 루트)에 한 번만 위임해서 처리한다.
app.addEventListener("click", async event => {
  const subButton = event.target.closest("[data-subtab]");
  if (subButton) {
    openTab(subButton.dataset.subtab, subButton.dataset.sub);
    return;
  }

  const tab = event.target.closest("[data-nav]");

  if (tab) {
    openTab(tab.dataset.nav || "home");
    return;
  }

  if (event.target.closest("[data-logout]")) {
    if (supabase) await supabase.auth.signOut();
  }
});

// 화면이 바뀔 때 현재 탭이 탭 바 가운데로 오도록 살짝 스크롤한다.
new MutationObserver(() => {
  const strip = app.querySelector(".qtabs");
  const active = strip && strip.querySelector(".qtab.on");
  if (!strip || !active) return;

  const stripBox = strip.getBoundingClientRect();
  const activeBox = active.getBoundingClientRect();
  if (!strip.clientWidth || !activeBox.width) return;

  strip.scrollLeft += activeBox.left - stripBox.left - (strip.clientWidth - activeBox.width) / 2;
}).observe(app, { childList: true });



const institutionTypes = ["어린이집", "유치원", "초등학교", "중학교", "고등학교", "기타"];

function defaultFamilySettings() {
  return {
    institutions: [
      { id: "kindergarten", name: "유치원", type: "유치원" },
      { id: "daycare", name: "어린이집", type: "어린이집" }
    ],
    children: [
      { id: "eden", name: "이든이", birthYear: 2021, institutionId: "kindergarten" },
      { id: "gaon", name: "가온이", birthYear: 2023, institutionId: "daycare" },
      { id: "gyeoun", name: "겨운이", birthYear: 2024, institutionId: "daycare" }
    ]
  };
}

function esc(value = "") {
  return String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

function monthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function showMessage(message) {
  alert(message);
}

function renderLogin() {
  app.innerHTML = `
    <main class="shell login-shell">
      <section class="card login-card">
        <div class="login-badge" aria-hidden="true">🏡</div>
        <div class="eyebrow">JEONG FAMILY</div>
        <h1>정가네</h1>
        <p>우리 가족의 일상과 기록을<br>한곳에 모아요.</p>
        <button id="google-login" class="primary-button">Google 계정으로 시작하기</button>
        <small class="login-note">가족 계정으로 로그인하면 기록이 함께 쌓여요</small>
      </section>
    </main>`;
  document.querySelector("#google-login").addEventListener("click", async () => {
    if (!supabase) return showMessage("Supabase 환경변수를 먼저 확인해줘.");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin }
    });
    if (error) showMessage("로그인 오류: " + error.message);
  });
}

// 알림 없이 저장만 시도한다. 다른 키로 조용히 넘어가야 하는 화면에서 쓴다.
async function writeSection(key, value) {
  if (!supabase || !currentUser || !currentFamilyId) {
    return { ok: false, error: { message: "가족 공간 로그인이 필요해." } };
  }

  const { error } = await supabase.from("family_data").upsert({
    user_id: currentUser.id,
    family_id: currentFamilyId,
    key,
    value,
    updated_at: new Date().toISOString()
  }, { onConflict: "family_id,key" });

  return error ? { ok: false, error } : { ok: true, error: null };
}

async function saveSection(key, value) {
  const result = await writeSection(key, value);
  if (!result.ok) {
    showMessage("저장하지 못했어요: " + result.error.message);
    return false;
  }

  return true;
}

// 알림 없이 읽기만 시도한다. value는 없으면 null.
async function readSection(key) {
  if (!supabase || !currentUser || !currentFamilyId) {
    return { ok: false, error: { message: "가족 공간 로그인이 필요해." } };
  }

  const { data, error } = await supabase
    .from("family_data")
    .select("value")
    .eq("family_id", currentFamilyId)
    .eq("key", key)
    .maybeSingle();

  return error ? { ok: false, error } : { ok: true, value: data?.value ?? null };
}

// null은 아직 저장된 자료가 없다는 뜻, undefined는 불러오기 오류야.
async function loadSection(key) {
  if (!supabase || !currentUser || !currentFamilyId) return undefined;

  const result = await readSection(key);
  if (!result.ok) {
    showMessage("불러오지 못했어요: " + result.error.message);
    return undefined;
  }

  return result.value;
}

async function loadFamilySettings() {
  const saved = await loadSection("아이들 프로필 설정");
  if (saved === undefined) return null;
  if (!saved || !Array.isArray(saved.children) || !Array.isArray(saved.institutions)) {
    return defaultFamilySettings();
  }
  return saved;
}

// 메인 화면 메모장 (family_data의 "가족 메모장" 키에 모아 둔다 — 기기 간 그대로 열린다)
const MEMO_KEY = "가족 메모장";
const MEMO_LIMIT = 100;

function memoStamp(iso) {
  const date = new Date(iso);
  if (isNaN(date)) return "";
  const now = new Date();
  let hours = date.getHours();
  const ampm = hours < 12 ? "오전" : "오후";
  hours = hours % 12 || 12;
  const time = `${ampm} ${hours}:${String(date.getMinutes()).padStart(2, "0")}`;
  if (date.toDateString() === now.toDateString()) return `오늘 ${time}`;
  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${time}`;
}

function linkifyMemo(text) {
  return esc(text).replace(/https?:\/\/[^\s<]+/g, url =>
    `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`
  );
}

function legacyCopy(text) {
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-2000px";
    area.style.left = "-2000px";
    area.style.fontSize = "16px";
    document.body.appendChild(area);
    area.focus();
    area.select();
    try { area.setSelectionRange(0, area.value.length); } catch (_) {}
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return !!ok;
  } catch (error) {
    console.warn("copy:", error);
    return false;
  }
}

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => legacyCopy(text));
  }
  return Promise.resolve(legacyCopy(text));
}

async function renderHome() {
  app.innerHTML = `
    <main class="shell" data-page="home">
      ${appHeader("home")}

      <section class="welcome">
        <img src="${brothersImage}" alt="우리 삼형제" class="welcome-photo" />
        <div class="welcome-body">
          <div class="eyebrow">OUR FAMILY SPACE</div>
          <h1>정가네 다섯식구</h1>
          <p>우리 가족의 하루를 담는 작은 공간이에요.</p>
        </div>
      </section>

      <section class="card home-today">
        <div class="memo-head">
          <div class="memo-title">
            <div class="eyebrow">TODAY</div>
            <h2>☀️ 오늘 요약</h2>
          </div>
          <span class="memo-count" id="today-date"></span>
        </div>
        <div class="today-grid" id="today-grid">
          <div class="today-loading">오늘 것들을 모으는 중…</div>
        </div>
        <p class="today-note" id="today-note"></p>
      </section>

      <section class="card home-memo">
        <div class="memo-head">
          <div class="memo-title">
            <div class="eyebrow">FAMILY MEMO</div>
            <h2>📝 메모장</h2>
          </div>
          <span class="memo-count" id="memo-count">0개</span>
        </div>
        <p class="memo-hint">한 번 적으면 폰을 바꿔도 그대로 열려요.</p>

        <textarea id="memo-input" class="memo-input" rows="3"
          placeholder="적어 둘 내용이나 링크를 붙여넣어 줘. 줄바꿈도 그대로 남아."></textarea>
        <div class="memo-bar">
          <button type="button" class="primary-button memo-save" id="memo-save">💾 저장</button>
          <button type="button" class="soft-button memo-refresh" id="memo-refresh" aria-label="메모 새로고침">⟳</button>
        </div>
        <div class="memo-status" id="memo-status" aria-live="polite"></div>

        <div class="memo-list" id="memo-list">
          <div class="memo-empty">메모를 불러오는 중…</div>
        </div>
      </section>

      <section class="card home-quick">
        <div class="eyebrow">QUICK MOVE</div>
        <h2>빠른 이동</h2>
        <div class="quick-grid">
          ${navItems.filter(item => item.key !== "home").map(item => `
            <button type="button" class="quick-card" data-nav="${esc(item.key)}">
              <span class="quick-ic" aria-hidden="true">${item.icon}</span>
              <span class="quick-name">${esc(item.label)}</span>
            </button>`).join("")}
        </div>
      </section>

      <p class="home-note">
        우리 가족의 소중한 기록을 한곳에 모아요 ♡
      </p>
    </main>`;

  const listBox = document.querySelector("#memo-list");
  const input = document.querySelector("#memo-input");
  const saveButton = document.querySelector("#memo-save");
  const status = document.querySelector("#memo-status");
  let memos = [];
  let statusTimer = null;

  const setStatus = message => {
    if (!status) return;
    status.textContent = message;
    clearTimeout(statusTimer);
    if (message) statusTimer = setTimeout(() => { status.textContent = ""; }, 1800);
  };

  const draw = () => {
    if (!listBox) return;
    document.querySelector("#memo-count").textContent = `${memos.length}개`;

    if (!memos.length) {
      listBox.innerHTML = `<div class="memo-empty">아직 적어 둔 메모가 없어요.<br>위 칸에 쓰고 <b>💾 저장</b>을 눌러 줘.</div>`;
      return;
    }

    listBox.innerHTML = memos.map(memo => `
      <article class="memo-item">
        <p class="memo-body">${linkifyMemo(memo.text)}</p>
        <div class="memo-foot">
          <span class="memo-time">${esc(memoStamp(memo.createdAt))}</span>
          <button type="button" class="memo-btn copy" data-memo-copy="${esc(memo.id)}">📋 복사</button>
          <button type="button" class="memo-btn del" data-memo-del="${esc(memo.id)}">🗑 삭제</button>
        </div>
      </article>`).join("");
  };

  const persist = async next => {
    const ok = await saveSection(MEMO_KEY, { memos: next });
    if (ok) memos = next;
    return ok;
  };

  const loadMemos = async () => {
    const saved = await loadSection(MEMO_KEY);
    if (!listBox || !listBox.isConnected) return;   // 기다리는 사이 다른 화면으로 이동했으면 그만둔다
    if (saved === undefined) {
      listBox.innerHTML = `<div class="memo-empty">메모를 불러오지 못했어요.<br>⟳ 를 눌러 다시 시도해 줘.</div>`;
      return;
    }
    memos = Array.isArray(saved?.memos)
      ? saved.memos
          .filter(item => item && item.text)
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      : [];
    draw();
  };

  saveButton.addEventListener("click", async () => {
    const text = input.value.replace(/[ \t]+\n/g, "\n").trim();
    if (!text) {
      input.focus();
      setStatus("적어 둘 내용을 먼저 넣어 줘");
      return;
    }
    if (saveButton.disabled) return;

    saveButton.disabled = true;
    saveButton.textContent = "저장 중…";

    const memo = {
      id: `memo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text,
      createdAt: new Date().toISOString()
    };

    try {
      const ok = await persist([memo, ...memos].slice(0, MEMO_LIMIT));
      if (ok && listBox?.isConnected) {
        input.value = "";
        draw();
        setStatus("저장했어요 ✓");
      }
    } finally {
      if (saveButton.isConnected) {
        saveButton.disabled = false;
        saveButton.textContent = "💾 저장";
      }
    }
  });

  document.querySelector("#memo-refresh").addEventListener("click", async () => {
    await loadMemos();
    setStatus("새로 불러왔어요");
  });

  listBox.addEventListener("click", async event => {
    const copyButton = event.target.closest("[data-memo-copy]");
    if (copyButton) {
      const memo = memos.find(item => item.id === copyButton.dataset.memoCopy);
      if (!memo) return;
      const ok = await copyText(memo.text);
      if (!ok) {
        setStatus("복사하지 못했어요 — 메모를 길게 눌러 직접 복사해 줘");
        return;
      }
      copyButton.textContent = "복사됨!";
      copyButton.classList.add("done");
      clearTimeout(copyButton._timer);
      copyButton._timer = setTimeout(() => {
        if (!copyButton.isConnected) return;
        copyButton.textContent = "📋 복사";
        copyButton.classList.remove("done");
      }, 1400);
      return;
    }

    const deleteButton = event.target.closest("[data-memo-del]");
    if (deleteButton) {
      const id = deleteButton.dataset.memoDel;
      if (!confirm("이 메모를 지울까요?")) return;
      deleteButton.disabled = true;
      const ok = await persist(memos.filter(item => item.id !== id));
      if (!ok) {
        deleteButton.disabled = false;
        return;
      }
      if (listBox.isConnected) {
        draw();
        setStatus("메모를 지웠어요");
      }
    }
  });

  await loadMemos();
  await loadHomeToday();
}

// 홈의 오늘 요약: 식단·장보기·냉장고·쿠폰·집안일·남은 예산을 한 번에 모은다.
async function loadHomeToday() {
  const grid = document.querySelector("#today-grid");
  if (!grid) return;

  const now = new Date();
  const today = dateKey(now);
  const month = monthKey(now);
  const dayLabel = `${now.getMonth() + 1}월 ${now.getDate()}일`;
  const stamp = document.querySelector("#today-date");
  if (stamp) stamp.textContent = dayLabel;

  const pick = result => (result && result.ok ? result.value : null);

  const [shoppingRes, couponsRes, houseRes, familyMealRes, kidsRes] = await Promise.all([
    readSection("shopping-fridge"),
    readSection(COUPON_KEY),
    readSection("household-management"),
    readSection(`meal-calendar-family-${month}`),
    readSection(KIDS_SCHEDULE_KEY)
  ]);
  if (!grid.isConnected) return;

  const shopping = pick(shoppingRes) || {};
  const shoppingOpen = (Array.isArray(shopping.shopping) ? shopping.shopping : []).filter(item => !item.done).length;
  const fridgeCount = (Array.isArray(shopping.fridge) ? shopping.fridge : []).filter(item => !item.done).length;
  const freezerCount = (Array.isArray(shopping.freezer) ? shopping.freezer : []).filter(item => !item.done).length;

  let couponStore = pick(couponsRes);
  if (!couponListOf(couponStore) || !couponListOf(couponStore).length) {
    couponStore = pick(await readSection(COUPON_FALLBACK_KEY)) || couponStore;
  }
  const coupons = (couponListOf(couponStore) || []).filter(coupon => couponStatus(coupon) === "available");
  const soonCoupons = coupons.filter(coupon => {
    const left = couponDaysLeft(coupon.expiresAt);
    return left !== null && left >= 0 && left <= 3;
  }).length;

  const tasks = (pick(houseRes)?.tasks || []).filter(task => !task.done).length;

  // 애들일정: 오늘·내일 것을 홈에서 한눈에 보여 준다.
  const kidsOpen = (pick(kidsRes)?.items || []).filter(item => item && item.title && !item.done);
  const kidsToday = kidsOpen.filter(item => scheduleBucketOf(item) === "today");
  const kidsTomorrow = kidsOpen.filter(item => scheduleBucketOf(item) === "tomorrow");
  const kidsSoon = kidsToday.length + kidsTomorrow.length;

  let meal = pick(familyMealRes)?.records?.[today] || null;
  if (!meal || (!meal.breakfast && !meal.lunch && !meal.dinner)) {
    const [kinderRes, daycareRes] = await Promise.all([
      readSection(`meal-calendar-kindergarten-${month}`),
      readSection(`meal-calendar-daycare-${month}`)
    ]);
    meal = pick(kinderRes)?.records?.[today] || pick(daycareRes)?.records?.[today] || meal;
  }
  if (!grid.isConnected) return;
  const mealText = meal
    ? (meal.dinner || meal.lunch || meal.breakfast || "아직 없어요")
    : "아직 없어요";

  let budgetLeft = null;
  try {
    const { data: rows, error } = await supabase
      .from("budget_transactions")
      .select("type,amount,transaction_date")
      .eq("family_id", currentFamilyId)
      .gte("transaction_date", `${month}-01`);
    if (!error && Array.isArray(rows)) {
      const spent = rows
        .filter(row => row.type === "expense" && String(row.transaction_date || "").slice(0, 7) === month)
        .reduce((sum, row) => sum + Number(row.amount || 0), 0);
      budgetLeft = BUDGET_MONTHLY_FALLBACK - spent;
    }
  } catch (error) {
    budgetLeft = null;
  }
  if (!grid.isConnected) return;

  const stat = (key, sub, icon, main, label) => `
    <button type="button" class="today-stat" data-nav="${esc(key)}"${sub ? ` data-subtab="${esc(key)}" data-sub="${esc(sub)}"` : ""}>
      <span class="today-ic" aria-hidden="true">${icon}</span>
      <span class="today-body"><b>${esc(main)}</b><small>${esc(label)}</small></span>
    </button>`;

  grid.innerHTML = [
    stat("meal", "", "🍚", mealText, "오늘 저녁"),
    stat("kitchen", "shopping", "🛒", `${shoppingOpen}개`, "장볼 것"),
    stat("kitchen", "fridge", "🧊", `냉장 ${fridgeCount} · 냉동 ${freezerCount}`, "냉장실 · 냉동실"),
    stat("savings", "coupons", "🎫", `${coupons.length}장${soonCoupons ? ` · ${soonCoupons}장 임박` : ""}`, "쓸 수 있는 쿠폰"),
    stat("house", "kids", "📅", kidsSoon ? `${kidsSoon}개` : "없어요", "오늘·내일 애들일정"),
    stat("money", "budget", "💰", budgetLeft === null ? "가계부에서" : budgetWon(budgetLeft), "이번 달 남은 예산")
  ].join("");

  // 오늘·내일 애들일정 제목과 남은 집안일을 한 줄로 덧붙인다.
  const note = document.querySelector("#today-note");
  if (note) {
    const lines = [];
    const soonList = [...kidsToday, ...kidsTomorrow];
    if (soonList.length) {
      const shown = soonList.slice(0, 3).map(item => {
        const when = scheduleBucketOf(item) === "today" ? "오늘" : "내일";
        return `${when} ${item.title}`;
      });
      lines.push(`📅 ${shown.join(" · ")}${soonList.length > shown.length ? ` 외 ${soonList.length - shown.length}건` : ""}`);
    }
    if (tasks) lines.push(`🧹 집안일 ${tasks}개 남음`);
    note.textContent = lines.join("　");
    note.hidden = lines.length === 0;
  }
}

// 6개 큰 탭으로 이동한다. sub를 주면 그 탭의 하위 화면을 연다.
async function openTab(key, sub) {
  if (!key || key === "home") return renderHome();
  if (key === "meal") return openMealPlan();
  if (key === "kitchen") return openShoppingFridge(sub || tabSubs.kitchen);
  if (key === "savings") return openSavings(sub || tabSubs.savings);
  if (key === "money") return openMoney(sub || tabSubs.money);
  if (key === "house") return openSchedule(sub || tabSubs.house);
  return renderHome();
}

// 📅 일정 탭은 🧹 집안일 · 🧒 애들일정 두 화면을 가진다.
function openSchedule(sub) {
  tabSubs.house = sub === "kids" ? "kids" : "household";
  return tabSubs.house === "kids" ? openKidsSchedules() : openHouseholdManagement();
}

function openSavings(sub) {
  tabSubs.savings = sub === "events" || sub === "deals" ? sub : "coupons";
  if (tabSubs.savings === "events") return openMartEvents();
  if (tabSubs.savings === "deals") return openHotDeals();
  return openCoupons();
}

function openMoney(sub) {
  tabSubs.money = sub === "cards" ? "cards" : "budget";
  return tabSubs.money === "cards" ? openCardsMembership() : openBudget();
}

// 예전 화면 이름(즐겨찾기·테스트에서 쓰는 이름)도 같은 탭으로 이어 준다.
const LEGACY_SECTIONS = {
  "식단 & 급식표": ["meal"],
  "장보기 / 냉장고 재료": ["kitchen", "fridge"],
  "쿠폰 목록": ["savings", "coupons"],
  "핫딜정리": ["savings", "deals"],
  "카드/멤버십": ["money", "cards"],
  "가계부": ["money", "budget"],
  "집안 관리": ["house", "household"]
};

async function openSection(title) {
  if (!title || title === "홈") return renderHome();
  if (navItem(title)) return openTab(title);

  const mapped = LEGACY_SECTIONS[title];
  if (mapped) return openTab(mapped[0], mapped[1]);

  history.pushState({ jeongFamilyPage: "menu" }, "", location.href);
  const data = await loadSection(title);
  if (data === undefined) return;

  app.innerHTML = `
    <main class="shell">
      ${appHeader()}
      <button class="back-button" id="back">← 홈으로</button>
      <section class="card">
        <div class="eyebrow">OUR FAMILY SPACE</div>
        <h2>${esc(title)}</h2>
        <p>${esc(sections.find(item => item[1] === title)?.[2] || "")}</p>
        <textarea id="section-note" rows="8" placeholder="우리 가족의 내용을 자유롭게 적어줘.">${esc(data?.note || "")}</textarea>
        <button id="save-note" class="primary-button">클라우드에 저장하기</button>
      </section>
    </main>`;
  document.querySelector("#back").addEventListener("click", renderHome);
  document.querySelector("#save-note").addEventListener("click", async () => {
    const ok = await saveSection(title, { note: document.querySelector("#section-note").value });
    if (ok) showMessage("클라우드에 저장했어요!");
  });
}

async function openChildrenSettings() {
  const settings = await loadFamilySettings();
  if (!settings) return;

  const institutionOptions = settings.institutions.map(item =>
    `<option value="${esc(item.id)}">${esc(item.name || item.type)}</option>`
  ).join("");

  app.innerHTML = `
    <main class="shell">
      ${appHeader("meal")}
      <button class="back-button" id="back">← 홈으로</button>
      <section class="card">
        <div class="eyebrow">OUR FAMILY</div>
        <h2>아이들 프로필 & 기관 설정</h2>
        <p>아이마다 다니는 기관을 연결해두면 급식표를 기관별로 볼 수 있어.</p>
        <div class="settings-list">
          ${settings.children.map((child, index) => `
            <article class="setting-item">
              <h3>${esc(child.name)}</h3>
              <label>이름
                <input data-child-name="${index}" value="${esc(child.name)}">
              </label>
              <label>출생 연도
                <input data-child-year="${index}" type="number" min="2000" max="2035" value="${esc(child.birthYear)}">
              </label>
              <label>다니는 기관
                <select data-child-institution="${index}">
                  ${settings.institutions.map(inst => `
                    <option value="${esc(inst.id)}" ${child.institutionId === inst.id ? "selected" : ""}>
                      ${esc(inst.name || inst.type)}
                    </option>`).join("")}
                </select>
              </label>
            </article>`).join("")}
        </div>
        <h3>기관 목록</h3>
        <div class="settings-list">
          ${settings.institutions.map((inst, index) => `
            <article class="setting-item">
              <label>기관 이름
                <input data-inst-name="${index}" value="${esc(inst.name)}">
              </label>
              <label>기관 종류
                <select data-inst-type="${index}">
                  ${institutionTypes.map(type => `<option ${inst.type === type ? "selected" : ""}>${type}</option>`).join("")}
                </select>
              </label>
            </article>`).join("")}
        </div>
        <button id="add-institution" class="soft-button">＋ 기관 추가</button>
        <button id="save-settings" class="primary-button">프로필 저장하기</button>
      </section>
    </main>`;

  document.querySelector("#back").addEventListener("click", renderHome);
  document.querySelector("#add-institution").addEventListener("click", async () => {
    const id = `inst-${Date.now()}`;
    settings.institutions.push({ id, name: "새 기관", type: "기타" });
    const ok = await saveSection("아이들 프로필 설정", settings);
    if (ok) openChildrenSettings();
  });
  document.querySelector("#save-settings").addEventListener("click", async () => {
    settings.children.forEach((child, i) => {
      child.name = document.querySelector(`[data-child-name="${i}"]`).value.trim() || child.name;
      child.birthYear = Number(document.querySelector(`[data-child-year="${i}"]`).value) || child.birthYear;
      child.institutionId = document.querySelector(`[data-child-institution="${i}"]`).value;
    });
    settings.institutions.forEach((inst, i) => {
      inst.name = document.querySelector(`[data-inst-name="${i}"]`).value.trim() || inst.name;
      inst.type = document.querySelector(`[data-inst-type="${i}"]`).value;
    });
    const ok = await saveSection("아이들 프로필 설정", settings);
    if (ok) showMessage("아이들 프로필을 저장했어!");
  });
}


const FAMILY_MEAL_ID = "family";

function familyMealKey(month) {
  return `meal-calendar-${FAMILY_MEAL_ID}-${month}`;
}

function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function mergeMealRecords(target, source) {
  if (!source || typeof source !== "object") return target;

  Object.keys(source).forEach(date => {
    const entry = source[date];
    if (!entry || typeof entry !== "object") return;
    if (!entry.breakfast && !entry.lunch && !entry.dinner) return;

    const current = target[date];
    if (current && (current.breakfast || current.lunch || current.dinner)) return;

    target[date] = {
      breakfast: entry.breakfast || "",
      lunch: entry.lunch || "",
      dinner: entry.dinner || ""
    };
  });

  return target;
}

// 우리집 식단은 유치원·어린이집과 상관없는 공통 달력 하나(meal-calendar-family-{월})에 모은다.
// 공통 달력이 비어 있으면 예전 기관별 달력(meal-calendar-{기관}-{월})을 합쳐서 보여주고,
// 저장은 공통 달력에만 한다. 예전 기관별 키는 지우지 않고 그대로 둔다.
async function loadFamilyMealRecords(month, settings) {
  const saved = await loadSection(familyMealKey(month));
  if (saved === undefined) return null;

  const records = {};
  if (saved !== null) {
    // 공통 달력이 이미 있으면 그 달력만 쓴다(빈 달력이어도 예전 기관별 값을 다시 끌어오지 않는다).
    mergeMealRecords(records, saved?.records);
    return { records, legacy: false };
  }

  const institutions = settings?.institutions || [];
  for (const institution of institutions) {
    const legacy = await loadSection(`meal-calendar-${institution.id}-${month}`);
    if (legacy === undefined) return null;
    mergeMealRecords(records, legacy?.records);
  }

  return { records, legacy: Object.keys(records).length > 0 };
}

function mealTodayHtml(entry) {
  const lines = [
    ["🌅 아침", entry?.breakfast],
    ["☀️ 점심", entry?.lunch],
    ["🌙 저녁", entry?.dinner]
  ].filter(([, value]) => value);

  if (!lines.length) {
    return `<p class="meal-today-empty">오늘 식단은 아직 비어 있어요. 아래 달력에서 적어줘 📝</p>`;
  }

  return `<div class="meal-today-lines">
    ${lines.map(([label, value]) => `
      <div class="meal-today-line">
        <span class="meal-today-label">${label}</span>
        <span class="meal-today-text">${esc(value)}</span>
      </div>`).join("")}
  </div>`;
}

async function openMealPlan() {
  const settings = await loadFamilySettings();
  if (!settings) return;

  if (!settings.institutions.length) {
    showMessage("먼저 '아이들 / 기관 설정'에서 기관을 추가해줘.");
    return openChildrenSettings();
  }

  const month = monthKey();
  const today = dateKey();

  const familyPlan = await loadFamilyMealRecords(month, settings);
  if (!familyPlan) return;

  const mealData = await Promise.all(
    settings.institutions.map(async institution => {
      const storageKey = `meal-${institution.id}-${month}`;
      const saved = await loadSection(storageKey);

      return { institution, storageKey, saved };
    })
  );

  if (mealData.some(item => item.saved === undefined)) return;

  app.innerHTML = `
    <main class="shell">
      ${appHeader("meal")}
      <button class="back-button" id="back">← 홈으로</button>

      <section class="card">
        <div class="eyebrow">OUR FAMILY MEAL PLAN</div>
        <h2>🍚 우리집 식단</h2>
        <p>${month} · 우리 가족이 먹는 아침·점심·저녁이에요. 유치원·어린이집과 상관없이 하나로 모여요.</p>

        ${mealTodayHtml(familyPlan.records[today])}
        ${familyPlan.legacy
          ? `<p class="meal-legacy-note">예전에 기관별로 나뉘어 저장돼 있던 식단을 합쳐서 보여주고 있어요. 저장하면 우리집 식단으로 모여요.</p>`
          : ""}

        <button type="button" class="primary-button" id="open-family-calendar">
          📅 날짜별 식단 달력 열기
        </button>
      </section>

      <section class="card">
        <div class="eyebrow">SCHOOL MEAL</div>
        <h2>🏫 기관 급식표</h2>
        <p>유치원·어린이집 급식표 사진과 메모예요. 우리집 식단은 위쪽에 따로 있어요.</p>

        ${mealData.map(({ institution, saved }) => `
          <div class="meal-institution-card" data-institution-id="${esc(institution.id)}">
            <h3>${esc(institution.name)} 급식표</h3>
            <p>${esc(institution.type)} · ${month}</p>

            <div class="meal-image-area">
              ${saved?.photo
                ? `<img class="meal-preview" data-enlarge-meal
                    src="${esc(saved.photo)}" alt="${esc(institution.name)} 급식표"
                    style="cursor:zoom-in;">`
                : `<div class="empty-preview">이번 달 급식표 사진을 올려줘 📷</div>`
              }
            </div>

            <label class="meal-upload-label">📷 급식표 사진
              <input type="file" class="meal-photo-input" data-meal-photo accept="image/*">
            </label>

            <label class="meal-note-label">📝 메모
              <textarea data-meal-note rows="2"
                placeholder="알레르기, 특별식 등 메모">${esc(saved?.note || "")}</textarea>
            </label>

            <button type="button" data-save-meal class="primary">
              ${saved?.photo ? "급식표 사진 교체하기" : "급식표 사진 저장하기"}
            </button>
          </div>
        `).join("")}

        <button class="soft-button" id="manage-children">
          아이들 / 기관 설정
        </button>
      </section>
    </main>`;

  document.querySelector("#back").addEventListener("click", renderHome);
  document.querySelector("#manage-children").addEventListener("click", openChildrenSettings);
  document.querySelector("#open-family-calendar").addEventListener("click", openFamilyMealCalendar);

  document.querySelectorAll(".meal-institution-card").forEach(card => {
    const institutionId = card.dataset.institutionId;
    const item = mealData.find(data => data.institution.id === institutionId);

    card.querySelector("[data-save-meal]").addEventListener("click", async () => {
      const file = card.querySelector("[data-meal-photo]").files[0];
      let photo = item.saved?.photo || null;

      if (file) {
        try {
          photo = await compressImage(file);
        } catch {
          return showMessage("사진을 읽지 못했어. 다른 사진으로 다시 시도해줘.");
        }
      }

      const note = card.querySelector("[data-meal-note]").value;

      if (!photo && !note.trim()) {
        return showMessage("사진을 올리거나 메모를 적어줘.");
      }

      const ok = await saveSection(item.storageKey, {
        photo,
        note,
        month,
        institutionId,
        institutionName: item.institution.name
      });

      if (ok) {
        showMessage(`${item.institution.name} 급식표를 저장했어! ❤️`);
        openMealPlan();
      }
    });
  });

  document.querySelectorAll("[data-enlarge-meal]").forEach(img => {
    img.addEventListener("click", () => {
      const overlay = document.createElement("div");
      overlay.style.cssText = `
        position:fixed; inset:0; z-index:9999;
        background:rgba(0,0,0,0.85);
        display:flex; align-items:center; justify-content:center;
        padding:20px; cursor:zoom-out;
      `;

      overlay.innerHTML = `
        <img src="${esc(img.src)}"
          style="max-width:100%; max-height:90vh; object-fit:contain; border-radius:12px;">
      `;

      overlay.addEventListener("click", () => overlay.remove());
      document.body.appendChild(overlay);
    });
  });
}

async function openFamilyMealCalendar() {
  const settings = await loadFamilySettings();
  if (!settings) return;

  const today = new Date();
  let viewDate = new Date(today.getFullYear(), today.getMonth(), 1);
  let selectedDate = dateKey(today);
  let records = {};
  let legacy = false;

  async function loadMonth() {
    const loaded = await loadFamilyMealRecords(monthKey(viewDate), settings);
    if (!loaded) return false;
    records = loaded.records;
    legacy = loaded.legacy;
    return true;
  }

  function render() {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const lastDate = new Date(year, month + 1, 0).getDate();

    let days = "";
    for (let i = 0; i < firstDay; i++) {
      days += `<div></div>`;
    }

    for (let day = 1; day <= lastDate; day++) {
      const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const hasMeal = records[key] &&
        (records[key].breakfast || records[key].lunch || records[key].dinner);
      const selected = key === selectedDate;

      days += `
        <button type="button" class="meal-day${selected ? " on" : ""}" data-meal-day="${key}">
          <strong>${day}</strong>
          <span class="meal-day-mark">${hasMeal ? "●" : ""}</span>
        </button>`;
    }

    const meal = records[selectedDate] || {};
    const monthText = `${year}-${String(month + 1).padStart(2, "0")}`;

    app.innerHTML = `
      <main class="shell">
        ${appHeader("meal")}
        <button class="back-button" id="calendar-back">← 식단으로</button>
        <section class="card">
          <div class="eyebrow">OUR FAMILY MEAL CALENDAR</div>
          <h2>🍚 우리집 식단 달력</h2>
          <p>우리 가족 아침·점심·저녁이에요. 유치원·어린이집 급식표와는 따로 저장돼요.</p>

          ${legacy
            ? `<p class="meal-legacy-note">예전에 기관별로 나뉘어 저장돼 있던 식단을 합쳐서 보여주고 있어요. 저장하면 이 달 전체가 우리집 식단으로 옮겨져요.</p>`
            : ""}

          <div class="meal-calendar-head">
            <button type="button" id="prev-month" class="soft-button">← 이전 달</button>
            <strong>${year}년 ${month + 1}월</strong>
            <button type="button" id="next-month" class="soft-button">다음 달 →</button>
          </div>

          <div class="meal-weekdays">
            ${["일", "월", "화", "수", "목", "금", "토"].map(day => `<strong>${day}</strong>`).join("")}
          </div>

          <div class="meal-days">
            ${days}
          </div>

          <div class="meal-detail">
            <h3>${selectedDate} 우리집 식단</h3>

            <label>🌅 아침
              <textarea id="meal-breakfast" rows="2" placeholder="아침 메뉴를 입력해줘">${esc(meal.breakfast || "")}</textarea>
            </label>

            <label>☀️ 점심
              <textarea id="meal-lunch" rows="2" placeholder="점심 메뉴를 입력해줘">${esc(meal.lunch || "")}</textarea>
            </label>

            <label>🌙 저녁
              <textarea id="meal-dinner" rows="2" placeholder="저녁 메뉴를 입력해줘">${esc(meal.dinner || "")}</textarea>
            </label>

            <button id="save-calendar-meal" class="primary-button">이 날짜 식단 저장하기</button>
          </div>
        </section>
      </main>`;

    document.querySelector("#calendar-back").onclick = () => openMealPlan();

    document.querySelector("#prev-month").onclick = async () => {
      viewDate = new Date(year, month - 1, 1);
      selectedDate = `${viewDate.getFullYear()}-${String(viewDate.getMonth() + 1).padStart(2, "0")}-01`;
      if (await loadMonth()) render();
    };

    document.querySelector("#next-month").onclick = async () => {
      viewDate = new Date(year, month + 1, 1);
      selectedDate = `${viewDate.getFullYear()}-${String(viewDate.getMonth() + 1).padStart(2, "0")}-01`;
      if (await loadMonth()) render();
    };

    document.querySelectorAll("[data-meal-day]").forEach(button => {
      button.onclick = () => {
        selectedDate = button.dataset.mealDay;
        render();
      };
    });

    document.querySelector("#save-calendar-meal").onclick = async () => {
      const breakfast = document.querySelector("#meal-breakfast").value.trim();
      const lunch = document.querySelector("#meal-lunch").value.trim();
      const dinner = document.querySelector("#meal-dinner").value.trim();

      if (!breakfast && !lunch && !dinner) {
        delete records[selectedDate];
      } else {
        records[selectedDate] = { breakfast, lunch, dinner };
      }

      const ok = await saveSection(familyMealKey(monthText), { records, month: monthText, scope: "family" });

      if (ok) {
        legacy = false;
        showMessage("우리집 식단을 저장했어! ❤️");
        render();
      }
    };
  }

  if (await loadMonth()) render();
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const image = new Image();
      image.onerror = reject;
      image.onload = () => {
        const maxSide = 1400;
        const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function loadCurrentFamily() {
  if (!supabase || !currentUser) return false;

  const { data, error } = await supabase
    .from("family_members")
    .select("family_id")
    .eq("user_id", currentUser.id)
    .maybeSingle();

  if (error || !data?.family_id) {
    showMessage("가족 공간을 불러오지 못했어요: " + (error?.message || "가족 구성원 등록을 확인해 줘."));
    currentFamilyId = null;
    return false;
  }

  currentFamilyId = data.family_id;
  return true;
}
async function start() {
  if (!supabase) return renderLogin();

  const { data: { session }, error } = await supabase.auth.getSession();

  if (error) {
    showMessage("로그인 정보를 확인하지 못했어: " + error.message);
    return renderLogin();
  }

  currentUser = session?.user || null;

  if (currentUser) {
    const familyLoaded = await loadCurrentFamily();

    if (familyLoaded) {
      await renderHome();
    } else {
      renderLogin();
    }
  } else {
    currentFamilyId = null;
    renderLogin();
  }

  supabase.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user || null;

    if (currentUser) {
      Promise.resolve().then(async () => {
        const familyLoaded = await loadCurrentFamily();

        if (familyLoaded) {
          await renderHome();
        } else {
          renderLogin();
        }
      });
    } else {
      currentFamilyId = null;
      renderLogin();
    }
  });
}

// ===== 내 쿠폰 목록 화면 =====
// family_data의 "coupons-v1" 키 하나에 { coupons: [...] } 로 모아 둔다 (기기 간 동기화).
const COUPON_KEY = "coupons-v1";
// coupons-v1이 비서 계정으로 먼저 만들어져 은주 님 계정에는 안 보이거나 저장이 막힐 때 쓰는 예비 자리.
// 2026-11-10에 은주 님이 직접 만든 키라 읽기·쓰기가 모두 열려 있다. 다른 필드(note 등)는 그대로 지킨다.
const COUPON_FALLBACK_KEY = "장보기 / 냉장고 재료";
const COUPON_TYPES = {
  offline: { label: "오프라인", icon: "🏪" },
  online: { label: "온라인", icon: "🌐" },
  event: { label: "행사", icon: "🎉" }
};

function couponTypeOf(coupon) {
  const type = coupon?.type;
  return COUPON_TYPES[type] ? type : "offline";
}

function couponToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function couponDaysLeft(dateText) {
  if (!dateText) return null;
  const [year, month, day] = String(dateText).split("-").map(Number);
  if (!year || !month || !day) return null;
  const target = new Date(year, month - 1, day);
  if (isNaN(target.getTime())) return null;
  return Math.round((target - couponToday()) / 86400000);
}

function couponDateText(dateText) {
  if (!dateText) return "";
  const [year, month, day] = String(dateText).split("-");
  if (!year || !month || !day) return String(dateText);
  return `${year}.${month}.${day}`;
}

function couponIsEvent(coupon) {
  return couponTypeOf(coupon) === "event";
}

function couponStatus(coupon) {
  if (coupon.used) return "used";
  const days = couponDaysLeft(coupon.expiresAt);
  if (days !== null && days < 0) return "expired";
  return "available";
}

function couponDday(coupon) {
  const status = couponStatus(coupon);
  if (status === "used") return { text: "사용 완료", tone: "done" };
  if (status === "expired") return { text: couponIsEvent(coupon) ? "종료" : "만료", tone: "done" };

  const days = couponDaysLeft(coupon.expiresAt);
  if (days === null) return { text: "기간 없음", tone: "none" };
  if (days === 0) return { text: "오늘 마감", tone: "urgent" };
  if (days <= 3) return { text: `D-${days}`, tone: "urgent" };
  if (days <= 7) return { text: `D-${days}`, tone: "soon" };
  return { text: `D-${days}`, tone: "calm" };
}

function couponSort(a, b) {
  const rank = coupon => (couponStatus(coupon) === "available" ? 0 : 1);
  if (rank(a) !== rank(b)) return rank(a) - rank(b);

  const daysA = couponDaysLeft(a.expiresAt);
  const daysB = couponDaysLeft(b.expiresAt);
  if (daysA === null && daysB === null) return 0;
  if (daysA === null) return 1;
  if (daysB === null) return -1;

  // 사용 가능: 마감 임박순 / 사용 완료·만료: 최근 것부터
  return couponStatus(a) === "available" ? daysA - daysB : daysB - daysA;
}

function couponStoreOf(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}

function couponListOf(value) {
  const store = couponStoreOf(value);
  return store && Array.isArray(store.coupons) ? store.coupons : null;
}

async function openCoupons() {
  tabSubs.savings = "coupons";
  let saved = await loadSection(COUPON_KEY);
  if (saved === undefined) return;

  let activeKey = COUPON_KEY;
  let fallbackStore = null;

  const primaryList = couponListOf(saved);
  if (!primaryList || primaryList.length === 0) {
    const fallback = await loadSection(COUPON_FALLBACK_KEY);
    const fallbackList = couponListOf(fallback);
    if (fallbackList && fallbackList.length > 0) {
      saved = fallback;
      activeKey = COUPON_FALLBACK_KEY;
      fallbackStore = couponStoreOf(fallback);
    }
  }

  let store = couponStoreOf(saved) || {};
  let coupons = Array.isArray(store.coupons) ? store.coupons : [];
  let filter = "all";
  let editingId = null;

  function newCouponId() {
    return `cpn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function readForm() {
    const value = id => document.querySelector(id)?.value.trim() || "";
    return {
      type: COUPON_TYPES[document.querySelector("#couponType")?.value] ? document.querySelector("#couponType").value : "offline",
      brand: value("#couponBrand"),
      title: value("#couponTitle"),
      benefit: value("#couponBenefit"),
      benefitCap: value("#couponBenefitCap"),
      minSpend: value("#couponMinSpend"),
      expiresAt: value("#couponExpires"),
      startsAt: value("#couponStarts"),
      uses: value("#couponUses"),
      condition: value("#couponCondition"),
      memo: value("#couponMemo")
    };
  }

  function fillForm(coupon) {
    const fields = {
      "#couponType": couponTypeOf(coupon),
      "#couponBrand": coupon?.brand || "",
      "#couponTitle": coupon?.title || "",
      "#couponBenefit": coupon?.benefit || "",
      "#couponBenefitCap": coupon?.benefitCap || "",
      "#couponMinSpend": coupon?.minSpend || "",
      "#couponExpires": coupon?.expiresAt || "",
      "#couponStarts": coupon?.startsAt || "",
      "#couponUses": coupon?.uses || "",
      "#couponCondition": coupon?.condition || "",
      "#couponMemo": coupon?.memo || ""
    };
    Object.entries(fields).forEach(([selector, fieldValue]) => {
      const field = document.querySelector(selector);
      if (field) field.value = fieldValue;
    });
    document.querySelector("#couponFormTitle").textContent = coupon ? "쿠폰 수정" : "쿠폰 추가";
  }

  function openForm(coupon = null) {
    editingId = coupon?.id || null;
    fillForm(coupon);
    const modal = document.querySelector("#couponModal");
    if (modal) modal.hidden = false;
    document.querySelector("#couponBrand")?.focus();
  }

  function closeForm() {
    editingId = null;
    const modal = document.querySelector("#couponModal");
    if (modal) modal.hidden = true;
  }

  // 예비 키에 저장할 때는 그 키의 최신 값을 먼저 읽어 note 같은 다른 필드를 지킨다.
  async function saveFallback(next) {
    const fresh = await readSection(COUPON_FALLBACK_KEY);
    const freshStore = fresh.ok ? couponStoreOf(fresh.value) : null;
    const base = freshStore
      || fallbackStore
      || (activeKey === COUPON_FALLBACK_KEY ? couponStoreOf(store) : null)
      || {};
    const result = await writeSection(COUPON_FALLBACK_KEY, { ...base, coupons: next });
    if (!result.ok) {
      showMessage("저장하지 못했어요: " + result.error.message);
      return false;
    }

    activeKey = COUPON_FALLBACK_KEY;
    fallbackStore = { ...base, coupons: next };
    coupons = next;
    return true;
  }

  async function persist(next) {
    if (activeKey === COUPON_FALLBACK_KEY) return saveFallback(next);

    const result = await writeSection(COUPON_KEY, { ...store, coupons: next });
    if (result.ok) {
      coupons = next;
      return true;
    }

    // coupons-v1이 이 계정에 잠겨 있으면(RLS·중복키) 알림 없이 예비 키로 넘어간다.
    return saveFallback(next);
  }

  function couponCardHtml(coupon) {
    const status = couponStatus(coupon);
    const type = COUPON_TYPES[couponTypeOf(coupon)];
    const dday = couponDday(coupon);
    const closed = status !== "available";
    const period = coupon.startsAt && coupon.expiresAt
      ? `${couponDateText(coupon.startsAt)} ~ ${couponDateText(coupon.expiresAt)}`
      : coupon.expiresAt
        ? `~ ${couponDateText(coupon.expiresAt)}`
        : coupon.startsAt
          ? `${couponDateText(coupon.startsAt)} ~`
          : "기간 없음";

    const conds = [
      coupon.minSpend ? ["최소 결제", coupon.minSpend] : null,
      [couponIsEvent(coupon) ? "행사 기간" : "사용 기간", period],
      coupon.uses ? ["사용 횟수", coupon.uses] : null
    ].filter(Boolean);

    return `
      <article class="coupon-card${closed ? " is-done" : ""}${dday.tone === "urgent" ? " is-urgent" : ""}" data-coupon-id="${esc(coupon.id)}">
        <div class="coupon-head">
          <span class="coupon-brand">${esc(coupon.brand || "쿠폰")}</span>
          <span class="coupon-chip ${esc(couponTypeOf(coupon))}">${type.icon} ${type.label}</span>
          <span class="coupon-dday ${dday.tone}">${esc(dday.text)}</span>
        </div>

        <h3 class="coupon-title">${esc(coupon.title || "쿠폰")}</h3>

        ${coupon.benefit || coupon.benefitCap
          ? `<p class="coupon-benefit">${esc(coupon.benefit || "할인")}${coupon.benefitCap ? `<small>${coupon.benefit ? " · " : ""}${esc(coupon.benefitCap)}</small>` : ""}</p>`
          : ""}

        <dl class="coupon-conds">
          ${conds.map(([label, text]) => `
            <div${label === "사용 기간" || label === "행사 기간" ? ' class="wide"' : ""}><dt>${esc(label)}</dt><dd>${esc(text)}</dd></div>
          `).join("")}
        </dl>

        ${coupon.condition ? `<p class="coupon-note"><b>결제 조건</b> ${esc(coupon.condition)}</p>` : ""}
        ${coupon.memo ? `<p class="coupon-note"><b>메모</b> ${esc(coupon.memo)}</p>` : ""}

        <div class="coupon-actions">
          <label class="coupon-check">
            <input type="checkbox" data-coupon-used="${esc(coupon.id)}" ${coupon.used ? "checked" : ""}>
            <span>${couponIsEvent(coupon) ? "참여 완료" : "사용 완료"}</span>
          </label>
          <button type="button" class="small-button push" data-coupon-edit="${esc(coupon.id)}">수정</button>
          <button type="button" class="small-button danger" data-coupon-del="${esc(coupon.id)}">삭제</button>
        </div>
      </article>`;
  }

  function render() {
    const visible = coupons
      .filter(coupon => filter === "all" || couponTypeOf(coupon) === filter)
      .slice()
      .sort(couponSort);

    const available = visible.filter(coupon => couponStatus(coupon) === "available");
    const closed = visible.filter(coupon => couponStatus(coupon) !== "available");

    const countOf = value => coupons.filter(coupon =>
      value === "all" || couponTypeOf(coupon) === value
    ).length;

    const eventOnly = filter === "event";
    const availableTitle = eventOnly ? "진행 중인 행사" : "사용 가능";
    const closedTitle = eventOnly ? "지난 행사" : "사용 완료·만료";

    const filterButton = (value, label) => `
      <button type="button" class="soft-button${filter === value ? " on" : ""}" data-coupon-filter="${value}">
        ${label} <small>${countOf(value)}</small>
      </button>`;

    const emptyBox = coupons.length
      ? `<div class="coupon-empty">${filter === "all" ? "" : esc(COUPON_TYPES[filter].label) + " "}쿠폰이 아직 없어요.<br>+ 쿠폰 추가로 담아 둘 수 있어요.</div>`
      : `<div class="coupon-empty">아직 담아 둔 쿠폰이 없어요.<br>받은 쿠폰을 <b>+ 쿠폰 추가</b>로 하나씩 모아 봐요 🎫</div>`;

    app.innerHTML = `
      <main class="shell" data-page="coupons">
        ${appHeader("savings")}
        <button class="back-button" id="couponBack">← 홈으로</button>
        ${subNav("savings", "coupons")}

        <header class="page-header">
          <div class="eyebrow">MY COUPONS</div>
          <h1>🎫 쿠폰함</h1>
          <p>받아 둔 할인쿠폰을 오프라인·온라인·행사로 나눠서 봐요.</p>
        </header>

        <section class="card coupon-board">
          <div class="coupon-board-head">
            <div>
              <h2>내가 가진 쿠폰</h2>
              <p>사용 가능 <b>${coupons.filter(coupon => couponStatus(coupon) === "available").length}개</b> · 전체 ${coupons.length}개</p>
            </div>
            <button type="button" class="primary coupon-add" id="couponAdd">+ 쿠폰 추가</button>
          </div>

          <div class="tab-menu" id="couponFilters" aria-label="쿠폰 구분">
            ${filterButton("all", "전체")}
            ${filterButton("offline", "🏪 오프라인")}
            ${filterButton("online", "🌐 온라인")}
            ${filterButton("event", "🎉 행사")}
          </div>

          ${available.length ? `
            <section class="coupon-group">
              <h3 class="coupon-group-title">${availableTitle} <span>${available.length}</span></h3>
              <div class="coupon-list">${available.map(couponCardHtml).join("")}</div>
            </section>` : ""}

          ${closed.length ? `
            <section class="coupon-group closed">
              <h3 class="coupon-group-title">${closedTitle} <span>${closed.length}</span></h3>
              <div class="coupon-list">${closed.map(couponCardHtml).join("")}</div>
            </section>` : ""}

          ${visible.length ? "" : emptyBox}
        </section>
      </main>

      <div class="coupon-modal" id="couponModal" hidden>
        <div class="coupon-modal-backdrop" data-coupon-close></div>
        <section class="coupon-sheet" role="dialog" aria-modal="true" aria-labelledby="couponFormTitle">
          <div class="coupon-sheet-head">
            <h2 id="couponFormTitle">쿠폰 추가</h2>
            <button type="button" class="coupon-close" data-coupon-close aria-label="닫기">✕</button>
          </div>

          <form id="couponForm">
            <label>구분
              <select id="couponType">
                <option value="offline">🏪 오프라인 매장</option>
                <option value="online">🌐 온라인</option>
                <option value="event">🎉 행사</option>
              </select>
            </label>

            <label>브랜드 / 사용처
              <input id="couponBrand" placeholder="예: GS25, 쿠팡, 이마트" required>
            </label>

            <label>쿠폰 제목
              <input id="couponTitle" placeholder="예: GS ALL 멤버십 연결하면 50% 할인" required>
            </label>

            <div class="form-grid">
              <label>할인 혜택
                <input id="couponBenefit" placeholder="예: 50% 할인">
              </label>
              <label>최대 할인 금액
                <input id="couponBenefitCap" placeholder="예: 최대 3,000원">
              </label>
            </div>

            <div class="form-grid">
              <label>최소 결제 금액
                <input id="couponMinSpend" placeholder="예: 5,000원">
              </label>
              <label>사용 횟수
                <input id="couponUses" placeholder="예: 1번">
              </label>
            </div>

            <div class="form-grid">
              <label>시작일
                <input type="date" id="couponStarts">
              </label>
              <label>마감일
                <input type="date" id="couponExpires">
              </label>
            </div>

            <label>결제 조건 · 유의사항
              <textarea id="couponCondition" rows="2" placeholder="예: 토스 앱에서 GS ALL 멤버십 연동 후 페이스페이 결제"></textarea>
            </label>

            <label>추가 메모
              <textarea id="couponMemo" rows="2" placeholder="나만의 메모 (선택)"></textarea>
            </label>

            <div class="coupon-form-actions">
              <button type="button" class="soft-button" data-coupon-close>취소</button>
              <button type="submit" class="primary" id="couponSubmit">저장</button>
            </div>
          </form>
        </section>
      </div>`;

    document.querySelector("#couponBack").addEventListener("click", renderHome);
    document.querySelector("#couponAdd").addEventListener("click", () => openForm());

    document.querySelectorAll("[data-coupon-filter]").forEach(button => {
      button.addEventListener("click", () => {
        filter = button.dataset.couponFilter;
        render();
      });
    });

    document.querySelectorAll("[data-coupon-close]").forEach(button => {
      button.addEventListener("click", closeForm);
    });

    document.querySelectorAll("[data-coupon-edit]").forEach(button => {
      button.addEventListener("click", () => {
        const coupon = coupons.find(item => item.id === button.dataset.couponEdit);
        if (coupon) openForm(coupon);
      });
    });

    document.querySelectorAll("[data-coupon-del]").forEach(button => {
      button.addEventListener("click", async () => {
        const id = button.dataset.couponDel;
        const coupon = coupons.find(item => item.id === id);
        if (!coupon) return;
        if (!confirm(`"${coupon.title || "쿠폰"}"을(를) 지울까요?`)) return;
        button.disabled = true;
        const ok = await persist(coupons.filter(item => item.id !== id));
        if (ok) render();
        else button.disabled = false;
      });
    });

    document.querySelectorAll("[data-coupon-used]").forEach(input => {
      input.addEventListener("change", async () => {
        const id = input.dataset.couponUsed;
        const nowIso = new Date().toISOString();
        const next = coupons.map(coupon => coupon.id === id
          ? { ...coupon, used: input.checked, usedAt: input.checked ? nowIso : null, updatedAt: nowIso }
          : coupon);
        input.disabled = true;
        const ok = await persist(next);
        if (ok) render();
        else input.disabled = false;
      });
    });

    document.querySelector("#couponForm").addEventListener("submit", async event => {
      event.preventDefault();

      const form = readForm();
      if (!form.brand || !form.title) {
        showMessage("브랜드와 쿠폰 제목은 꼭 적어 줘.");
        return;
      }

      const nowIso = new Date().toISOString();
      let next;

      if (editingId) {
        next = coupons.map(coupon => coupon.id === editingId
          ? { ...coupon, ...form, updatedAt: nowIso }
          : coupon);
      } else {
        next = [{
          id: newCouponId(),
          ...form,
          used: false,
          usedAt: null,
          createdAt: nowIso,
          updatedAt: nowIso
        }, ...coupons];
      }

      const submitButton = document.querySelector("#couponSubmit");
      if (submitButton) submitButton.disabled = true;

      if (await persist(next)) {
        editingId = null;
        render();
      } else if (submitButton) {
        submitButton.disabled = false;
      }
    });

    if (editingId === null) {
      const modal = document.querySelector("#couponModal");
      if (modal && !modal.hidden) modal.hidden = true;
    }
  }

  render();
}
async function openShoppingFridge(sub = "fridge") {
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    alert("로그인이 필요해요.");
    return;
  }

  tabSubs.kitchen = sub === "freezer" || sub === "shopping" ? sub : "fridge";
  let activeTab = tabSubs.kitchen;
  const key = "shopping-fridge";

  const { data, error } = await supabase
    .from("family_data")
    .select("value")
    .eq("family_id", currentFamilyId)
    .eq("key", key)
    .maybeSingle();

  if (error) {
    alert("데이터를 불러오지 못했어요: " + error.message);
    return;
  }

  // 예전에 저장한 냉장고 목록(items.fridge)은 그대로 냉장실로 쓰고,
  // 냉동실은 items.freezer에 새로 쌓는다. 장보기·마트 행사도 이 키 하나에 같이 들어 있다.
  let items = data?.value && typeof data.value === "object" ? data.value : {};
  items.shopping = Array.isArray(items.shopping) ? items.shopping : [];
  items.fridge = Array.isArray(items.fridge) ? items.fridge : [];
  items.freezer = Array.isArray(items.freezer) ? items.freezer : [];
  items.events = Array.isArray(items.events) ? items.events : [];

  function escapeText(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  async function saveItems() {
    if (!currentFamilyId) {
      alert("가족 공간을 확인할 수 없어요.");
      return false;
    }

    const { error } = await supabase
      .from("family_data")
      .upsert({
        user_id: user.id,
        family_id: currentFamilyId,
        key,
        value: items,
        updated_at: new Date().toISOString()
      }, { onConflict: "family_id,key" });

    if (error) {
      alert("저장하지 못했어요: " + error.message);
      return false;
    }

    return true;
  }

  const listOf = tab => (tab === "fridge" ? items.fridge : tab === "freezer" ? items.freezer : items.shopping);
  const labelOf = { fridge: "냉장실", freezer: "냉동실", shopping: "장보기" };
  const iconOf = { fridge: "🧊", freezer: "❄️", shopping: "🛒" };

  function storageHtml(tab) {
    const list = listOf(tab);
    const label = labelOf[tab];
    const openCount = list.filter(item => !item.done).length;

    return `
      <section class="card" id="storageSection">
        <div class="memo-head">
          <div class="memo-title">
            <div class="eyebrow">${tab === "fridge" ? "FRIDGE" : "FREEZER"}</div>
            <h2>${iconOf[tab]} ${label} 식재료</h2>
          </div>
          <span class="memo-count">${openCount}개${list.length !== openCount ? ` · 다 쓴 ${list.length - openCount}개` : ""}</span>
        </div>
        <p class="memo-hint">넣어 둔 것을 적어 두고, 다 쓰면 체크해요.</p>

        <form id="fridgeForm" class="inline-form">
          <input id="fridgeName" placeholder="${label}에 넣을 식재료 이름" required />
          <button class="primary" type="submit">+ ${label}</button>
        </form>

        <div id="fridgeList">
          ${list.map((item, index) => `
            <div class="growth-record">
              <label>
                <input type="checkbox" data-check-fridge="${index}" ${item.done ? "checked" : ""}>
                <span style="${item.done ? "text-decoration:line-through;color:#a8988a" : ""}">
                  ${escapeText(item.name)}
                </span>
              </label>
              <div class="row-actions">
                <button type="button" class="ghost" data-move-fridge="${index}">
                  ${tab === "fridge" ? "❄️ 냉동실로" : "🧊 냉장실로"}
                </button>
                <button type="button" class="ghost" data-delete-fridge="${index}">삭제</button>
              </div>
            </div>
          `).join("") || `<p>${label}에 넣어 둔 식재료가 없어요.</p>`}
        </div>
      </section>`;
  }

  function shoppingHtml() {
    return `
      <section class="card" id="shoppingSection">
        <div class="memo-head">
          <div class="memo-title">
            <div class="eyebrow">SHOPPING LIST</div>
            <h2>🛒 장보기 목록</h2>
          </div>
          <span class="memo-count">${items.shopping.filter(item => !item.done).length}개 남음</span>
        </div>

        <form id="shoppingForm" class="inline-form">
          <input id="shoppingName" placeholder="살 물건을 입력해 줘" required />
          <button class="primary" type="submit">+ 추가</button>
        </form>

        <div id="shoppingList">
          ${items.shopping.map((item, index) => `
            <div class="growth-record">
              <label>
                <input type="checkbox" data-check-shopping="${index}"
                  ${item.done ? "checked" : ""}>
                <span style="${item.done ? "text-decoration:line-through;color:#a8988a" : ""}">
                  ${escapeText(item.name)}
                </span>
              </label>
              <div class="row-actions">
                ${item.done ? `<button type="button" class="ghost" data-adopt-shopping="${index}">🧊 냉장실로</button>` : ""}
                <button type="button" class="ghost" data-delete-shopping="${index}">삭제</button>
              </div>
            </div>
          `).join("") || "<p>아직 장보기 목록이 없어요.</p>"}
        </div>
      </section>`;
  }

  function render() {
    app.innerHTML = `
      <main class="shell" data-page="kitchen">
        ${appHeader("kitchen")}
        ${subNav("kitchen", activeTab)}

        <header class="page-header">
          <div class="eyebrow">OUR FAMILY KITCHEN</div>
          <h1>🧊 냉장고·장</h1>
          <p>냉장실 · 냉동실 · 장보기를 한곳에서 관리해요.</p>
        </header>

        <div class="tab-menu" id="kitchenCounts">
          ${["fridge", "freezer", "shopping"].map(tab => `
            <button type="button" class="soft-button${activeTab === tab ? " on" : ""}"
              data-subtab="kitchen" data-sub="${tab}">
              ${iconOf[tab]} ${labelOf[tab]} ${listOf(tab).length}
            </button>`).join("")}
        </div>

        ${activeTab === "shopping" ? shoppingHtml() : storageHtml(activeTab)}
      </main>`;

    bindKitchen();
  }

  function bindKitchen() {
    const main = app.querySelector('[data-page="kitchen"]');
    if (!main) return;

    main.addEventListener("submit", async event => {
      if (event.target.closest("#fridgeForm")) {
        event.preventDefault();
        const name = main.querySelector("#fridgeName").value.trim();
        if (!name) return;
        listOf(activeTab).push({ name, done: false });
        if (await saveItems()) render();
        return;
      }

      if (event.target.closest("#shoppingForm")) {
        event.preventDefault();
        const name = main.querySelector("#shoppingName").value.trim();
        if (!name) return;
        items.shopping.push({ name, done: false });
        if (await saveItems()) render();
      }
    });

    main.addEventListener("change", async event => {
      const fridgeCheck = event.target.closest("[data-check-fridge]");
      if (fridgeCheck) {
        const index = Number(fridgeCheck.dataset.checkFridge);
        const list = listOf(activeTab);
        if (!list[index]) return;
        list[index].done = fridgeCheck.checked;
        if (await saveItems()) render();
        return;
      }

      const shoppingCheck = event.target.closest("[data-check-shopping]");
      if (shoppingCheck) {
        const index = Number(shoppingCheck.dataset.checkShopping);
        if (!items.shopping[index]) return;
        items.shopping[index].done = shoppingCheck.checked;
        if (await saveItems()) render();
      }
    });

    main.addEventListener("click", async event => {
      const move = event.target.closest("[data-move-fridge]");
      if (move) {
        const index = Number(move.dataset.moveFridge);
        const from = listOf(activeTab);
        const item = from[index];
        if (!item) return;
        from.splice(index, 1);
        const to = activeTab === "fridge" ? items.freezer : items.fridge;
        to.push({ name: item.name, done: false });
        if (await saveItems()) render();
        return;
      }

      const del = event.target.closest("[data-delete-fridge]");
      if (del) {
        listOf(activeTab).splice(Number(del.dataset.deleteFridge), 1);
        if (await saveItems()) render();
        return;
      }

      const adopt = event.target.closest("[data-adopt-shopping]");
      if (adopt) {
        const index = Number(adopt.dataset.adoptShopping);
        const item = items.shopping[index];
        if (!item) return;
        items.fridge.push({ name: item.name, done: false });
        items.shopping.splice(index, 1);
        if (await saveItems()) render();
        return;
      }

      const delShopping = event.target.closest("[data-delete-shopping]");
      if (delShopping) {
        items.shopping.splice(Number(delShopping.dataset.deleteShopping), 1);
        if (await saveItems()) render();
      }
    });
  }

  render();
}


// ── 마트행사 날짜 파싱 ──────────────────────────────────────────────────
// "12/17", "12/15~12/22", "2026-12-17", "12/19" 같은 표기를 보고 있는 달 기준으로 읽는다.
function parseMartDateRange(text, viewYear, viewMonth) {
  const raw = String(text || "").trim();
  if (!raw) return null;

  const re = /(\d{4})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})|(\d{1,2})\s*[\/.]\s*(\d{1,2})/g;
  const tokens = [];
  let match;
  while ((match = re.exec(raw)) !== null) {
    if (match[1]) {
      tokens.push({ y: Number(match[1]), mo: Number(match[2]), d: Number(match[3]) });
    } else {
      tokens.push({ y: null, mo: Number(match[4]), d: Number(match[5]) });
    }
  }
  if (!tokens.length) return null;

  // 연도가 없는 날짜는 보고 있는 달과 가장 가까운 해로 잡는다(12월 화면이면 12/17 → 그해 12/17).
  const ref = new Date(viewYear, Math.max(0, Math.min(11, viewMonth - 1)), 15);
  const pickYear = (mo, d) => {
    let best = viewYear;
    let bestDiff = Infinity;
    for (let y = viewYear - 1; y <= viewYear + 1; y++) {
      const diff = Math.abs(new Date(y, mo - 1, d).getTime() - ref.getTime());
      if (diff < bestDiff) {
        bestDiff = diff;
        best = y;
      }
    }
    return best;
  };
  const makeDate = (token, fallbackYear) => {
    const { mo, d } = token;
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const y = token.y != null ? token.y : (fallbackYear != null ? fallbackYear : pickYear(mo, d));
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return dt;
  };

  const start = makeDate(tokens[0], null);
  if (!start) return null;
  let end = tokens.length > 1 ? makeDate(tokens[1], start.getFullYear()) : start;
  if (!end) return null;
  if (tokens.length > 1 && tokens[1].y == null && end < start) {
    end = makeDate(tokens[1], start.getFullYear() + 1);
    if (!end) return null;
  }
  if (end < start) end = start;

  return { start, end, startKey: dateKey(start), endKey: dateKey(end) };
}

function martTone(shop) {
  const name = String(shop || "");
  if (name.includes("세일")) return "sale";
  if (name.includes("롯데")) return "lotte";
  if (name.includes("홈플러스")) return "homeplus";
  if (name.includes("이마트")) return "emart";
  if (name.includes("코스트코")) return "costco";
  return "other";
}

function martDaysBetween(fromKey, toKey) {
  const [fy, fm, fd] = fromKey.split("-").map(Number);
  const [ty, tm, td] = toKey.split("-").map(Number);
  return Math.round((new Date(ty, tm - 1, td).getTime() - new Date(fy, fm - 1, fd).getTime()) / 86400000);
}

function martDateLabel(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const weekday = ["일", "월", "화", "수", "목", "금", "토"][new Date(y, m - 1, d).getDay()];
  return `${m}월 ${d}일 (${weekday})`;
}

// 알뜰 > 마트행사: shopping-fridge 키 안의 events를 읽고 쓴다(웹·미니앱 공통 데이터).
async function openMartEvents() {
  tabSubs.savings = "events";

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    alert("로그인이 필요해요.");
    return;
  }

  const key = "shopping-fridge";
  const { data, error } = await supabase
    .from("family_data")
    .select("value")
    .eq("family_id", currentFamilyId)
    .eq("key", key)
    .maybeSingle();

  if (error) {
    alert("마트 행사를 불러오지 못했어요: " + error.message);
    return;
  }

  let store = data?.value && typeof data.value === "object" ? data.value : {};
  store.shopping = Array.isArray(store.shopping) ? store.shopping : [];
  store.fridge = Array.isArray(store.fridge) ? store.fridge : [];
  store.freezer = Array.isArray(store.freezer) ? store.freezer : [];
  store.events = Array.isArray(store.events) ? store.events : [];

  const today = new Date();
  const todayKey = dateKey(today);
  let viewDate = new Date(today.getFullYear(), today.getMonth(), 1);
  let selectedDate = todayKey;
  // 처음에는 오늘 행사가 있으면 오늘 날짜만, 없으면 전체 목록을 보여 준다.
  let filterMode = store.events.some(item => {
    const range = parseMartDateRange(item.date, today.getFullYear(), today.getMonth() + 1);
    return range && todayKey >= range.startKey && todayKey <= range.endKey;
  }) ? "day" : "all";

  async function persist() {
    const { error: saveError } = await supabase
      .from("family_data")
      .upsert({
        user_id: user.id,
        family_id: currentFamilyId,
        key,
        value: store,
        updated_at: new Date().toISOString()
      }, { onConflict: "family_id,key" });

    if (saveError) {
      alert("저장하지 못했어요: " + saveError.message);
      return false;
    }
    return true;
  }

  function rangesForMonth(year, month) {
    return store.events.map(item => parseMartDateRange(item.date, year, month));
  }

  function eventsOnDate(dayKey, ranges) {
    return store.events
      .map((item, index) => ({ item, index, range: ranges[index] }))
      .filter(({ range }) => range && dayKey >= range.startKey && dayKey <= range.endKey);
  }

  function statusFor(range) {
    if (!range) return null;
    if (todayKey < range.startKey) {
      const days = martDaysBetween(todayKey, range.startKey);
      return { text: days === 1 ? "내일 시작" : `D-${days}`, tone: "upcoming" };
    }
    if (todayKey <= range.endKey) {
      return { text: range.startKey === range.endKey ? "오늘만" : "오늘 진행 중", tone: "today" };
    }
    return { text: "종료", tone: "ended" };
  }

  function moveMonth(step) {
    viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + step, 1);
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth() + 1;
    const ranges = rangesForMonth(year, month);
    const lastDate = new Date(year, month, 0).getDate();
    let picked = "";
    for (let day = 1; day <= lastDate && !picked; day++) {
      const dayKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      if (eventsOnDate(dayKey, ranges).length) picked = dayKey;
    }
    if (!picked) {
      const isThisMonth = year === today.getFullYear() && month === today.getMonth() + 1;
      picked = isThisMonth ? todayKey : `${year}-${String(month).padStart(2, "0")}-01`;
    }
    selectedDate = picked;
    filterMode = "day";
    render();
  }

  function render() {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth() + 1;
    const monthPad = String(month).padStart(2, "0");
    const firstDay = new Date(year, month - 1, 1).getDay();
    const lastDate = new Date(year, month, 0).getDate();
    const ranges = rangesForMonth(year, month);

    const shops = [];
    store.events.forEach(item => {
      if (item && item.shop && !shops.includes(item.shop)) shops.push(item.shop);
    });

    let dayCells = "";
    for (let blank = 0; blank < firstDay; blank++) {
      dayCells += `<div class="mart-day is-blank" aria-hidden="true"></div>`;
    }
    for (let day = 1; day <= lastDate; day++) {
      const dayKey = `${year}-${monthPad}-${String(day).padStart(2, "0")}`;
      const hits = eventsOnDate(dayKey, ranges);
      const tones = [];
      hits.forEach(({ item }) => {
        const tone = martTone(item.shop);
        if (!tones.includes(tone)) tones.push(tone);
      });
      const isToday = dayKey === todayKey;
      const isSelected = filterMode === "day" && dayKey === selectedDate;
      dayCells += `
        <button type="button" class="mart-day${isToday ? " is-today" : ""}${isSelected ? " is-selected" : ""}${hits.length ? " has-event" : ""}"
          data-mart-day="${dayKey}" aria-label="${month}월 ${day}일${hits.length ? ` 행사 ${hits.length}건` : " 행사 없음"}">
          <span class="mart-day-num">${day}</span>
          <span class="mart-day-dots">${tones.slice(0, 3).map(tone => `<i class="mart-dot mart-${tone}"></i>`).join("")}</span>
          ${hits.length ? `<span class="mart-day-count">${hits.length}</span>` : ""}
        </button>`;
    }

    const visible = filterMode === "all"
      ? store.events.map((item, index) => ({ item, index, range: ranges[index] }))
      : eventsOnDate(selectedDate, ranges);
    const isTodayList = filterMode === "day" && selectedDate === todayKey;
    const listTitle = filterMode === "all" ? "전체 행사" : `${martDateLabel(selectedDate)} 행사`;

    const listHtml = visible.map(({ item, index, range }) => {
      const status = statusFor(range);
      const tone = martTone(item.shop);
      const price = Number(item.price || 0);
      return `
        <div class="event-record mart-tone-${tone}${status && status.tone === "today" ? " is-today" : ""}${status && status.tone === "ended" ? " is-ended" : ""}">
          <div class="event-record-top">
            <span class="mart-tag mart-${tone}"><i class="mart-dot mart-${tone}"></i>${esc(item.shop)}</span>
            ${status ? `<span class="mart-status ${status.tone}">${status.text}</span>` : ""}
          </div>
          <strong>${esc(item.name)}</strong>
          <p class="event-price">할인 가격: ${price > 0 ? price.toLocaleString("ko-KR") + "원" : "가격 미정"}</p>
          ${item.date ? `<p>행사 기간: ${esc(item.date)}</p>` : ""}
          ${item.memo ? `<p>메모: ${esc(item.memo)}</p>` : ""}
          <div class="row-actions">
            <button type="button" class="ghost" data-add-shopping="${index}">🛒 장보기에 담기</button>
            <button type="button" class="ghost" data-delete-event="${index}">삭제</button>
          </div>
        </div>`;
    }).join("") || `<p class="mart-empty">${
      filterMode === "all"
        ? "아직 등록된 행사가 없어요."
        : `<strong>${martDateLabel(selectedDate)}</strong>에 진행 중인 행사가 없어요.`
    }</p>`;

    app.innerHTML = `
      <main class="shell" data-page="events">
        ${appHeader("savings")}
        <button class="back-button" id="eventBack">← 홈으로</button>
        ${subNav("savings", "events")}

        <header class="page-header">
          <div class="eyebrow">MART EVENTS</div>
          <h1>🏪 마트행사</h1>
          <p>달력에서 날짜를 누르면 그날 진행 중인 마트 할인을 모아 보여 드려요. 장보기 목록으로 바로 넘길 수 있어요.</p>
        </header>

        <section class="card mart-calendar-card">
          <div class="mart-cal-head">
            <button type="button" class="soft-button mart-cal-nav" id="martPrevMonth" aria-label="이전 달">◀</button>
            <strong class="mart-cal-title">${year}년 ${month}월</strong>
            <button type="button" class="soft-button mart-cal-nav" id="martNextMonth" aria-label="다음 달">▶</button>
            <button type="button" class="soft-button mart-cal-today${filterMode === "day" && selectedDate === todayKey ? " on" : ""}" id="martToday">오늘</button>
          </div>
          <div class="mart-weekdays">
            ${["일", "월", "화", "수", "목", "금", "토"].map(w => `<strong>${w}</strong>`).join("")}
          </div>
          <div class="mart-days">${dayCells}</div>
          ${shops.length ? `<div class="mart-legend">
            ${shops.map(shop => `<span class="mart-legend-item"><i class="mart-dot mart-${martTone(shop)}"></i>${esc(shop)}</span>`).join("")}
          </div>` : ""}
        </section>

        <section class="card">
          <div class="mart-list-head">
            <div class="memo-title">
              <div class="eyebrow">${filterMode === "all" ? "ALL MART EVENTS" : "MART EVENTS BY DAY"}</div>
              <h2>🏷️ ${esc(listTitle)}${isTodayList ? ` <span class="mart-today-chip">오늘</span>` : ""}</h2>
            </div>
            <div class="mart-list-tools">
              <span class="memo-count">${visible.length}건</span>
              <button type="button" class="soft-button mart-view-toggle${filterMode === "all" ? " on" : ""}" id="martViewToggle">${filterMode === "all" ? "날짜별 보기" : "전체 보기"}</button>
            </div>
          </div>
          <div id="eventList">${listHtml}</div>
        </section>

        <section class="card">
          <div class="memo-title">
            <div class="eyebrow">ADD MART EVENT</div>
            <h2>➕ 행사 추가</h2>
          </div>
          <form id="eventForm">
            <label>마트 이름
              <input id="eventShop" placeholder="예: 세일마트, 홈플러스" required>
            </label>

            <label>행사 상품
              <input id="eventName" placeholder="예: 계란 30구" required>
            </label>

            <label>할인 가격 (원)
              <input id="eventPrice" type="number" min="0" placeholder="예: 5980" required>
            </label>

            <label>행사 기간
              <input id="eventDate" placeholder="예: 12/1~12/7">
            </label>

            <label>쿠폰 및 메모
              <textarea id="eventMemo" rows="2" placeholder="쿠폰 사용 조건이나 할인 정보"></textarea>
            </label>

            <button class="primary" type="submit">+ 행사 기록 저장</button>
          </form>
        </section>
      </main>`;

    const main = app.querySelector('[data-page="events"]');
    document.querySelector("#eventBack").onclick = renderHome;
    document.querySelector("#martPrevMonth").onclick = () => moveMonth(-1);
    document.querySelector("#martNextMonth").onclick = () => moveMonth(1);
    document.querySelector("#martToday").onclick = () => {
      const now = new Date();
      viewDate = new Date(now.getFullYear(), now.getMonth(), 1);
      selectedDate = dateKey(now);
      filterMode = "day";
      render();
    };
    document.querySelector("#martViewToggle").onclick = () => {
      filterMode = filterMode === "all" ? "day" : "all";
      render();
    };

    document.querySelector("#eventForm").onsubmit = async event => {
      event.preventDefault();

      const shop = document.querySelector("#eventShop").value.trim();
      const name = document.querySelector("#eventName").value.trim();
      const priceInput = document.querySelector("#eventPrice");
      const price = Number(priceInput.value);
      const date = document.querySelector("#eventDate").value.trim();
      const memo = document.querySelector("#eventMemo").value.trim();

      if (!shop || !name || priceInput.value === "") {
        alert("마트 이름, 상품명, 가격을 입력해 줘.");
        return;
      }

      store.events.unshift({
        id: "evt-" + Date.now().toString(36),
        shop,
        name,
        price,
        date,
        memo,
        createdAt: new Date().toISOString()
      });

      // 방금 넣은 행사가 보이도록 그 행사 시작 날짜로 달력을 옮겨 준다.
      const added = parseMartDateRange(date, viewDate.getFullYear(), viewDate.getMonth() + 1);
      if (added) {
        viewDate = new Date(added.start.getFullYear(), added.start.getMonth(), 1);
        selectedDate = added.startKey;
        filterMode = "day";
      } else {
        filterMode = "all";
      }

      if (await persist()) render();
    };

    main.addEventListener("click", async event => {
      const dayButton = event.target.closest("[data-mart-day]");
      if (dayButton) {
        selectedDate = dayButton.dataset.martDay;
        filterMode = "day";
        render();
        return;
      }

      const add = event.target.closest("[data-add-shopping]");
      if (add) {
        const item = store.events[Number(add.dataset.addShopping)];
        if (!item) return;
        store.shopping.push({ name: `${item.shop} ${item.name}`.trim(), done: false });
        if (await persist()) {
          add.textContent = "담았어요 ✓";
          add.disabled = true;
        }
        return;
      }

      const del = event.target.closest("[data-delete-event]");
      if (del) {
        const index = Number(del.dataset.deleteEvent);
        if (!store.events[index]) return;
        if (!confirm(`"${store.events[index].name}" 행사를 지울까요?`)) return;
        store.events.splice(index, 1);
        if (await persist()) render();
      }
    });
  }

  render();
}

async function openHouseholdManagement() {
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    alert("로그인이 필요해요.");
    return;
  }

  const key = "household-management";

  const { data, error } = await supabase
    .from("family_data")
    .select("value")
    .eq("family_id", currentFamilyId)
    .eq("key", key)
    .maybeSingle();

  if (error) {
    alert("집안일을 불러오지 못했어요: " + error.message);
    return;
  }

  let tasks = data?.value?.tasks || [];

 async function saveTasks() {
  if (!currentFamilyId) {
    alert("가족 공간을 확인할 수 없어요.");
    return false;
  }

  const { error } = await supabase
    .from("family_data")
    .upsert({
      user_id: user.id,
      family_id: currentFamilyId,
      key,
      value: { tasks },
      updated_at: new Date().toISOString()
    }, { onConflict: "family_id,key" });

  if (error) {
    alert("저장하지 못했어요: " + error.message);
    return false;
  }

  return true;
}

  function render() {
    app.innerHTML = `
      <main class="shell" data-page="schedule">
        ${appHeader("house")}
        <button class="back-button" id="houseBack">← 홈으로</button>
        ${subNav("house", "household")}

        <header class="page-header">
          <div class="eyebrow">OUR FAMILY HOME</div>
          <h1>🧹 집안일</h1>
          <p>오늘 할 일을 하나씩 정리해 봐요.</p>
        </header>

        <section class="card">
          <h2>✨ 집안일 추가하기</h2>
          <form id="houseForm">
            <input
              id="houseTask"
              placeholder="예: 거실 청소하기"
              required
            />
            <button class="primary" type="submit">
              + 할 일 추가
            </button>
          </form>
        </section>

        <section class="card">
          <h2>🧹 우리집 할 일</h2>
          <p id="houseProgress"></p>

          <div id="houseTaskList">
            ${tasks.map((task, index) => `
              <div class="house-task-card">
                <label>
                  <input
                    type="checkbox"
                    data-house-check="${index}"
                    ${task.done ? "checked" : ""}
                  />
                  <span style="${task.done ? "text-decoration:line-through;color:#a8988a" : ""}">
                    ${esc(task.name)}
                  </span>
                </label>
                <button
                  class="ghost"
                  data-house-delete="${index}"
                >삭제</button>
              </div>
            `).join("") || "<p>아직 등록된 집안일이 없어요. 하나 추가해 볼까요? ♡</p>"}
          </div>
        </section>
      </main>
    `;

    const completed = tasks.filter(task => task.done).length;
    document.querySelector("#houseProgress").textContent =
      `전체 ${tasks.length}개 중 ${completed}개 완료했어요 ❤️`;

    document.querySelector("#houseBack").onclick = renderHome;

    document.querySelector("#houseForm").onsubmit = async event => {
      event.preventDefault();

      const name = document.querySelector("#houseTask").value.trim();
      if (!name) return;

      tasks.push({
        id: Date.now().toString(),
        name,
        done: false
      });

      if (await saveTasks()) render();
    };

    document.querySelectorAll("[data-house-check]").forEach(input => {
      input.onchange = async () => {
        const index = Number(input.dataset.houseCheck);
        tasks[index].done = input.checked;

        if (await saveTasks()) render();
      };
    });

    document.querySelectorAll("[data-house-delete]").forEach(button => {
      button.onclick = async () => {
        tasks.splice(Number(button.dataset.houseDelete), 1);

        if (await saveTasks()) render();
      };
    });
  }

  render();
}



// ===== 📅 일정 · 🧒 애들일정 =====
// family_data의 "kids-schedules" 키에 { items: [...] }로 저장한다(웹·미니앱 공통).
// 항목: { id, date("YYYY-MM-DD"), endDate?, time?, child("전체"|"이든"|"가온"|"겨운"), title, memo?, done?, createdAt }
const KIDS_SCHEDULE_KEY = "kids-schedules";
const KIDS_CHOICES = ["전체", "이든", "가온", "겨운"];

// 오늘 기준 남은 날 (오늘 0, 내일 1, 지난 날 음수). 날짜가 이상하면 null.
function scheduleDiff(dateText) {
  const parts = String(dateText || "").split("-").map(Number);
  if (parts.length !== 3 || parts.some(n => !Number.isFinite(n) || n <= 0)) return null;
  const [year, month, day] = parts;
  const target = new Date(year, month - 1, day);
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - base) / 86400000);
}

// 오늘 / 내일 / 앞으로 / 지난 일정. 여러 날 일정이 오늘을 지나고 있으면 오늘로 본다.
function scheduleBucketOf(item) {
  if (!item) return "upcoming";
  const start = scheduleDiff(item.date);
  if (start === null) return "upcoming";
  const end = item.endDate ? scheduleDiff(item.endDate) : start;
  const last = end === null ? start : Math.max(start, end);
  if (last < 0) return "past";
  if (start <= 0) return "today";
  if (start === 1) return "tomorrow";
  return "upcoming";
}

function scheduleDayBadge(item) {
  const bucket = scheduleBucketOf(item);
  const diff = scheduleDiff(item.date);
  if (bucket === "today") return { text: diff === 0 ? "오늘 · D-DAY" : "진행 중", tone: "dday" };
  if (bucket === "tomorrow") return { text: "내일 · D-1", tone: "d1" };
  if (bucket === "past") return { text: "지난 일정", tone: "past" };
  return { text: diff === null ? "" : `D-${diff}`, tone: "soon" };
}

function scheduleDateText(dateText) {
  const parts = String(dateText || "").split("-").map(Number);
  if (parts.length !== 3 || parts.some(n => !Number.isFinite(n) || n <= 0)) return String(dateText || "");
  const [year, month, day] = parts;
  const date = new Date(year, month - 1, day);
  const weekday = "일월화수목금토"[date.getDay()];
  const thisYear = new Date().getFullYear();
  return `${year === thisYear ? "" : `${year}년 `}${month}월 ${day}일 (${weekday})`;
}

function scheduleSort(a, b) {
  const left = `${a?.date || ""} ${a?.time || "99:99"}`;
  const right = `${b?.date || ""} ${b?.time || "99:99"}`;
  if (left !== right) return left < right ? -1 : 1;
  return String(a?.title || "").localeCompare(String(b?.title || ""));
}

async function openKidsSchedules() {
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    alert("로그인이 필요해요.");
    return;
  }

  const key = KIDS_SCHEDULE_KEY;
  const { data, error } = await supabase
    .from("family_data")
    .select("value")
    .eq("family_id", currentFamilyId)
    .eq("key", key)
    .maybeSingle();

  if (error) {
    alert("애들일정을 불러오지 못했어요: " + error.message);
    return;
  }

  let store = data?.value && typeof data.value === "object" ? data.value : {};
  let items = (Array.isArray(store.items) ? store.items : []).filter(item => item && item.title);
  let filter = "전체";
  let showPast = false;
  let editingId = null;
  let pickedKid = "전체";

  async function persist(next) {
    if (!currentFamilyId) {
      alert("가족 공간을 확인할 수 없어요.");
      return false;
    }

    const { error } = await supabase
      .from("family_data")
      .upsert({
        user_id: user.id,
        family_id: currentFamilyId,
        key,
        value: { ...store, items: next },
        updated_at: new Date().toISOString()
      }, { onConflict: "family_id,key" });

    if (error) {
      alert("저장하지 못했어요: " + error.message);
      return false;
    }

    store = { ...store, items: next };
    items = next;
    return true;
  }

  // "전체" 일정은 아이를 가리지 않고 모두에게 보이는 일정이라 어느 필터에서도 함께 보여 준다.
  const matchesFilter = item => filter === "전체" || item.child === filter || item.child === "전체" || !item.child;

  function cardHtml(item) {
    const bucket = scheduleBucketOf(item);
    const badge = scheduleDayBadge(item);
    const kid = KIDS_CHOICES.includes(item.child) ? item.child : "전체";
    const when = [scheduleDateText(item.date)];
    if (item.endDate && item.endDate !== item.date) when.push(`~ ${scheduleDateText(item.endDate)}`);
    if (item.time) when.push(item.time);

    return `
      <article class="sched-card${bucket === "today" ? " is-today" : ""}${bucket === "tomorrow" ? " is-tomorrow" : ""}${item.done ? " is-done" : ""}">
        <button type="button" class="sched-check${item.done ? " on" : ""}" data-sched-check="${esc(item.id)}"
          aria-label="${item.done ? "완료 취소" : "완료"}" aria-pressed="${item.done ? "true" : "false"}">✓</button>
        <div class="sched-main">
          <div class="sched-tags">
            <span class="sched-kid${kid === "전체" ? " all" : ""}">${kid === "전체" ? "🧒 전체" : esc(kid)}</span>
            ${badge.text ? `<span class="sched-day ${badge.tone}">${esc(badge.text)}</span>` : ""}
          </div>
          <p class="sched-title">${esc(item.title)}</p>
          <p class="sched-when">${esc(when.join(" · "))}</p>
          ${item.memo ? `<p class="sched-memo">${esc(item.memo)}</p>` : ""}
        </div>
        <div class="sched-acts">
          <button type="button" class="sched-btn" data-sched-edit="${esc(item.id)}" aria-label="수정">✏️</button>
          <button type="button" class="sched-btn" data-sched-del="${esc(item.id)}" aria-label="삭제">🗑️</button>
        </div>
      </article>`;
  }

  function setKid(kid) {
    pickedKid = KIDS_CHOICES.includes(kid) ? kid : "전체";
    document.querySelectorAll("#schedKids [data-sched-kid]").forEach(button => {
      const on = button.dataset.schedKid === pickedKid;
      button.classList.toggle("on", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function openForm(item = null) {
    editingId = item?.id || null;
    const title = document.querySelector("#schedFormTitle");
    if (title) title.textContent = item ? "일정 수정" : "일정 추가";
    const fields = {
      "#schedDate": item?.date || dateKey(),
      "#schedEnd": item?.endDate || "",
      "#schedTime": item?.time || "",
      "#schedTitle": item?.title || "",
      "#schedMemo": item?.memo || ""
    };
    Object.entries(fields).forEach(([selector, value]) => {
      const field = document.querySelector(selector);
      if (field) field.value = value;
    });
    setKid(item?.child || "전체");
    const modal = document.querySelector("#schedModal");
    if (modal) modal.hidden = false;
    document.querySelector("#schedTitle")?.focus();
  }

  function closeForm() {
    editingId = null;
    const modal = document.querySelector("#schedModal");
    if (modal) modal.hidden = true;
  }

  function render() {
    const all = items.filter(matchesFilter).slice().sort(scheduleSort);
    const buckets = { today: [], tomorrow: [], upcoming: [], past: [] };
    all.forEach(item => buckets[scheduleBucketOf(item)].push(item));
    buckets.past = buckets.past.slice().reverse(); // 최근 지난 일정이 위로

    const countOf = child => items.filter(item =>
      child === "전체" ? true : item.child === child || item.child === "전체" || !item.child
    ).length;

    const chip = child => `
      <button type="button" class="sched-filter-btn${filter === child ? " on" : ""}" data-sched-filter="${esc(child)}"
        aria-pressed="${filter === child ? "true" : "false"}">
        ${child === "전체" ? "전체" : esc(child)} <small>${countOf(child)}</small>
      </button>`;

    const group = (title, list) => list.length ? `
      <section class="sched-group">
        <h3 class="sched-group-title">${title} <span>${list.length}</span></h3>
        ${list.map(cardHtml).join("")}
      </section>` : "";

    const emptyBox = items.length
      ? `<div class="sched-empty">${filter === "전체" ? "" : esc(filter) + " "}일정이 아직 없어요.<br>다른 아이를 골라 보거나 <b>+ 일정 추가</b>로 담아 둘 수 있어요.</div>`
      : `<div class="sched-empty">아직 담아 둔 애들일정이 없어요.<br><b>+ 일정 추가</b>로 태권도·소풍·병원 같은 일정을 하나씩 모아 봐요 📅</div>`;

    app.innerHTML = `
      <main class="shell" data-page="schedule-kids">
        ${appHeader("house")}
        <button class="back-button" id="schedBack">← 홈으로</button>
        ${subNav("house", "kids")}

        <header class="page-header">
          <div class="eyebrow">KIDS SCHEDULE</div>
          <h1>🧒 애들일정</h1>
          <p>이든·가온·겨운이 일정을 한곳에 모아요. 오늘·내일 일정은 위에 먼저 보여요.</p>
        </header>

        <section class="card sched-board">
          <div class="sched-board-head">
            <div>
              <h2>일정 목록</h2>
              <p class="hint">오늘·내일 <b>${buckets.today.length + buckets.tomorrow.length}건</b> · 보이는 일정 ${all.length}건</p>
            </div>
          </div>

          <div class="sched-filters" role="group" aria-label="아이별 보기">
            ${KIDS_CHOICES.map(chip).join("")}
          </div>

          <button type="button" class="primary sched-add" id="schedAdd">+ 일정 추가</button>

          ${group("☀️ 오늘", buckets.today)}
          ${group("🌤 내일", buckets.tomorrow)}
          ${group("📅 앞으로", buckets.upcoming)}
          ${all.length ? "" : emptyBox}

          ${buckets.past.length ? `
            <button type="button" class="sched-more" id="schedPastToggle" aria-expanded="${showPast ? "true" : "false"}">
              ${showPast ? "지난 일정 접기 ▴" : `지난 일정 ${buckets.past.length}건 보기 ▾`}
            </button>
            ${showPast ? group("🗂 지난 일정", buckets.past) : ""}` : ""}
        </section>
      </main>

      <div class="sched-modal" id="schedModal" hidden>
        <div class="sched-modal-backdrop" data-sched-close></div>
        <section class="sched-sheet" role="dialog" aria-modal="true" aria-labelledby="schedFormTitle">
          <div class="sched-sheet-head">
            <h2 id="schedFormTitle">일정 추가</h2>
            <button type="button" class="sched-close" data-sched-close aria-label="닫기">✕</button>
          </div>

          <form id="schedForm">
            <label>아이
              <div class="sched-kidpick" id="schedKids" role="group" aria-label="아이 고르기">
                ${KIDS_CHOICES.map(child => `
                  <button type="button" class="sched-kidbtn${child === pickedKid ? " on" : ""}" data-sched-kid="${esc(child)}"
                    aria-pressed="${child === pickedKid ? "true" : "false"}">${child === "전체" ? "🧒 전체" : esc(child)}</button>`).join("")}
              </div>
            </label>
            <div class="sched-form-row">
              <label>날짜 <input type="date" id="schedDate" required></label>
              <label>마지막 날 <input type="date" id="schedEnd"></label>
            </div>
            <div class="sched-form-row">
              <label>시간 <input type="time" id="schedTime"></label>
              <label>일정 <input id="schedTitle" placeholder="예: 이든 태권도" required></label>
            </div>
            <label>메모 <textarea id="schedMemo" rows="2" placeholder="준비물·장소·데리러 갈 시간 같은 것도 적어 둘 수 있어요."></textarea></label>
            <div class="sched-form-actions">
              <button type="button" class="soft-button" data-sched-close>취소</button>
              <button type="submit" class="primary" id="schedSave">저장</button>
            </div>
          </form>
        </section>
      </div>`;

    document.querySelector("#schedBack").onclick = renderHome;

    document.querySelectorAll("[data-sched-filter]").forEach(button => {
      button.onclick = () => {
        filter = button.dataset.schedFilter;
        render();
      };
    });

    document.querySelector("#schedAdd").onclick = () => openForm(null);

    const pastToggle = document.querySelector("#schedPastToggle");
    if (pastToggle) pastToggle.onclick = () => {
      showPast = !showPast;
      render();
    };

    document.querySelectorAll("[data-sched-check]").forEach(button => {
      button.onclick = async () => {
        const id = button.dataset.schedCheck;
        if (!items.some(item => item.id === id)) return;
        button.disabled = true;
        const next = items.map(item => item.id === id ? { ...item, done: !item.done } : item);
        if (await persist(next)) render();
        else button.disabled = false;
      };
    });

    document.querySelectorAll("[data-sched-edit]").forEach(button => {
      button.onclick = () => {
        const item = items.find(entry => entry.id === button.dataset.schedEdit);
        if (item) openForm(item);
      };
    });

    document.querySelectorAll("[data-sched-del]").forEach(button => {
      button.onclick = async () => {
        const id = button.dataset.schedDel;
        if (!confirm("이 일정을 지울까요?")) return;
        button.disabled = true;
        if (await persist(items.filter(item => item.id !== id))) render();
        else button.disabled = false;
      };
    });

    document.querySelectorAll("[data-sched-close]").forEach(element => {
      element.onclick = closeForm;
    });

    document.querySelector("#schedKids").addEventListener("click", event => {
      const button = event.target.closest("[data-sched-kid]");
      if (button) setKid(button.dataset.schedKid);
    });

    document.querySelector("#schedForm").onsubmit = async event => {
      event.preventDefault();

      const date = document.querySelector("#schedDate").value;
      const endDate = document.querySelector("#schedEnd").value;
      const time = document.querySelector("#schedTime").value;
      const title = document.querySelector("#schedTitle").value.trim();
      const memo = document.querySelector("#schedMemo").value.trim();

      if (!date) {
        document.querySelector("#schedDate").focus();
        return;
      }
      if (!title) {
        document.querySelector("#schedTitle").focus();
        return;
      }
      if (endDate && endDate < date) {
        alert("마지막 날은 시작일보다 뒤로 골라 주세요.");
        return;
      }

      const saveButton = document.querySelector("#schedSave");
      if (saveButton.disabled) return;
      saveButton.disabled = true;

      const before = editingId ? items.find(item => item.id === editingId) : null;
      const record = {
        id: before?.id || `kid-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        date,
        endDate: endDate || undefined,
        time: time || undefined,
        child: pickedKid,
        title,
        memo: memo || undefined,
        done: before ? !!before.done : false,
        createdAt: before?.createdAt || new Date().toISOString()
      };

      const next = before ? items.map(item => item.id === before.id ? record : item) : [...items, record];
      const ok = await persist(next);
      if (saveButton.isConnected) saveButton.disabled = false;
      if (!ok) return;

      closeForm();
      render();
    };
  }

  render();
}

// ===== 가계부: 한 달 예산(1,897,090원) 기준 + 1~12월 월별 확인 =====
// 2026-12-06 2027년 가용자금 21,325,081원을 12개월로 나눠 한 달 예산을 1,777,090원으로 잡았고,
// 2026-12-10 이든이 태권도(월 170,000원) 등록에 맞춰 교육·보육 +170,000원, 장난감·준비물 -20,000원, 의료비 -30,000원으로 옮겨 1,897,090원이 됨.
const BUDGET_MONTHLY_FALLBACK = 1897090;
// 웹 가계부를 열 때 설정 행이 옛 값(2070000·1771333·1775333 등)이면 위 값으로 자동 보정한다.
const BUDGET_MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

// 은주 님이 확정한 종목별 월 예산(합계 1,897,090원).
// cats는 실제 지출 내역에 저장되는 항목 이름이고, 교육·보육처럼 화면에서 합쳐 보는 항목은 여럿을 묶는다.
// 2026-12-10 KT M모바일 0600 회선 번호이동으로 3회선 실제 요금이 38,930원(우리원 2,100 + 헬로 18,330 + KT엠 18,500)이 되어
// 통신비를 26,000→39,000원으로 올리고, 늘어난 13,000원은 식비·생필품(551,757→538,757원)에서 뺐다. 총 월 예산은 그대로다.
// 2026-12-12 SK 7mobile 6022 회선(월 1,900원)까지 4회선이 되어 실제 요금 합계 40,830원에 맞춰 통신비를 39,000→40,830원으로 올리고,
// 늘어난 1,830원은 식비·생필품(538,757→536,927원)에서 뺐다. 총 월 예산 1,897,090원은 그대로다.
const BUDGET_CATEGORY_PLANS = [
  { label: "식비·생필품", budget: 536927, cats: ["식비·생필품"] },
  { label: "의료비", budget: 70000, cats: ["의료비"] },
  { label: "장난감·준비물", budget: 30000, cats: ["장난감·준비물", "장난감·용품"] },
  { label: "OTT·구독료", budget: 44000, cats: ["OTT"] },
  { label: "보험료", budget: 200000, cats: ["보험료"] },
  { label: "대출금", budget: 322000, cats: ["대출금"] },
  { label: "관리비·가스", budget: 270000, cats: ["관리비·가스"] },
  { label: "청약", budget: 80000, cats: ["청약", "청약저축"] },
  { label: "교육·보육", budget: 303333, cats: ["교육비", "보육료"] },
  { label: "통신비", budget: 40830, cats: ["통신비"] }
];

function budgetCatPlan(expenses) {
  const totals = {};
  expenses.forEach(item => {
    totals[item.category] = (totals[item.category] || 0) + Number(item.amount);
  });
  const planned = {};
  const rows = BUDGET_CATEGORY_PLANS.map(plan => {
    let used = 0;
    plan.cats.forEach(cat => { used += totals[cat] || 0; planned[cat] = true; });
    return { label: plan.label, budget: plan.budget, used };
  });
  const extra = Object.keys(totals)
    .filter(cat => !planned[cat] && totals[cat] > 0)
    .map(cat => ({ label: cat, budget: 0, used: totals[cat] }))
    .sort((a, b) => b.used - a.used);
  return { rows, extra };
}

function budgetCatRowMarkup(row) {
  const over = row.budget > 0 && row.used > row.budget;
  const percent = row.budget > 0 ? Math.round((row.used / row.budget) * 100) : 0;
  const width = Math.max(0, Math.min(100, percent));
  const left = row.budget - row.used;
  const foot = row.budget === 0
    ? '<span class="budget-cat-note">예산 미정</span>'
    : (over
      ? `<span class="budget-cat-over">${budgetWon(-left)} 초과</span>`
      : `<span class="budget-cat-left">${budgetWon(left)} 남음</span>`);
  return `
    <div class="budget-cat${over ? " over" : ""}${row.budget ? "" : " unbudgeted"}">
      <div class="budget-cat-top">
        <span class="budget-cat-name">${esc(row.label)}</span>
        <span class="budget-cat-amount"><strong>${budgetWon(row.used)}</strong>${row.budget ? ` / ${budgetWon(row.budget)}` : ""}</span>
      </div>
      ${row.budget ? `<div class="budget-cat-bar"><i style="width:${width}%"></i></div>` : ""}
      <div class="budget-cat-foot">
        ${foot}
        ${row.budget ? `<span class="budget-cat-percent">${percent}%</span>` : ""}
      </div>
    </div>`;
}

function budgetCategoryCard(yearMonth, monthExpense, monthlyBudget, monthExpenses) {
  const plan = budgetCatPlan(monthExpenses);
  const planTotal = BUDGET_CATEGORY_PLANS.reduce((sum, item) => sum + item.budget, 0);
  const plannedLeft = monthlyBudget - monthExpense;
  return `
    <section class="card">
      <h2>📊 ${yearMonth}월 항목별 지출</h2>
      <div class="budget-cat-sum">
        <span>종목 예산 합계 <strong>${budgetWon(planTotal)}</strong></span>
        <span>쓴 금액 <strong>${budgetWon(monthExpense)}</strong></span>
        <span>남은 금액 <strong class="${plannedLeft < 0 ? "budget-expense" : "budget-remaining"}">${budgetWon(plannedLeft)}</strong></span>
      </div>
      ${plan.rows.map(budgetCatRowMarkup).join("")}
      ${plan.extra.length ? `<div class="budget-cat-group">예산 밖 지출</div>${plan.extra.map(budgetCatRowMarkup).join("")}` : ""}
    </section>`;
}

function budgetMonthRange(year, month) {
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const end = month === 12
    ? `${year + 1}-01-01`
    : `${year}-${String(month + 1).padStart(2, "0")}-01`;
  return { start, end };
}

function budgetMonthEnd(year, month) {
  const lastDay = new Date(year, month, 0).getDate();
  return `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
}

function budgetWon(value) {
  return `${Number(value || 0).toLocaleString("ko-KR")}원`;
}

// ===== 카드 청구할인 실청구 정산 =====
// 지출 메모에 적어 둔 청구할인 예상 문구를 읽어, 카드사에서 확인한 실청구 금액으로
// 버튼 한 번에 바꿀 수 있게 한다. 할인 문구가 없는 일반 지출은 예전과 똑같이 동작한다.
//   · [할인예상: 2,069원 | 실청구 18,621원]   ← 새로 쓰는 표준 태그
//   · 560원 할인, 5,040원 청구
//   · 1,000원 할인 예상
//   · 청구 예상 4,887원
//   · [정산완료: 원금 20,690원 | 할인 2,069원]  ← 정산을 마친 뒤(이때 amount가 실청구액)
const BILLING_SETTLED_TAG = /\[정산완료\s*:\s*원금\s*([0-9,]+)\s*원\s*\|\s*할인\s*([0-9,]+)\s*원\]/;
const BILLING_EXPECTED_TAG = /\[할인예상\s*:\s*([0-9,]+)\s*원\s*\|\s*실청구\s*([0-9,]+)\s*원\]/;
// (예전에 손으로 적어 둔 메모) — 앞의 두 가지가 먼저 맞는지 보고, 없을 때만 본다.
const BILLING_LEGACY_PATTERNS = [
  { kind: "discountThenNet", re: /([0-9,]+)\s*원\s*할인[,\s]+([0-9,]+)\s*원\s*청구/ },
  { kind: "net", re: /청구\s*예상\s*([0-9,]+)\s*원/ },
  { kind: "discount", re: /([0-9,]+)\s*원\s*할인\s*예상/ }
];

function billingNumber(text) {
  return Number(String(text || "").replace(/[^0-9]/g, ""));
}

/**
 * 지출 한 건의 메모에서 청구할인 정보를 읽는다.
 * @returns {null | {settled:boolean, orig:number, net:number, discount:number,
 *                   matchStart:number, matchEnd:number, matchText:string}}
 *   settled=false면 amount가 원금, settled=true면 amount가 이미 실청구액이다.
 */
function parseBillingDiscount(amount, memo) {
  const current = Number(amount || 0);
  const text = String(memo || "");
  if (!(current > 0) || !text) return null;

  const settled = BILLING_SETTLED_TAG.exec(text);
  if (settled) {
    const orig = billingNumber(settled[1]);
    const discount = billingNumber(settled[2]);
    if (orig > 0 && discount > 0) {
      return {
        settled: true,
        orig,
        net: current,
        discount,
        matchStart: settled.index,
        matchEnd: settled.index + settled[0].length,
        matchText: settled[0]
      };
    }
  }

  const expected = BILLING_EXPECTED_TAG.exec(text);
  if (expected) {
    const discount = billingNumber(expected[1]);
    const net = billingNumber(expected[2]);
    if (discount > 0 && net > 0 && net < current) {
      return {
        settled: false,
        orig: current,
        net,
        discount,
        matchStart: expected.index,
        matchEnd: expected.index + expected[0].length,
        matchText: expected[0]
      };
    }
  }

  for (const pattern of BILLING_LEGACY_PATTERNS) {
    const found = pattern.re.exec(text);
    if (!found) continue;
    let discount = 0;
    let net = 0;
    if (pattern.kind === "discountThenNet") {
      discount = billingNumber(found[1]);
      net = billingNumber(found[2]);
    } else if (pattern.kind === "net") {
      net = billingNumber(found[1]);
      discount = current - net;
    } else {
      discount = billingNumber(found[1]);
      net = current - discount;
    }
    if (discount > 0 && net > 0 && net < current && discount === current - net) {
      return {
        settled: false,
        orig: current,
        net,
        discount,
        matchStart: found.index,
        matchEnd: found.index + found[0].length,
        matchText: found[0]
      };
    }
  }

  return null;
}

// 정산 문구가 괄호 안에 적혀 있었으면 괄호째 바꿔 괄호가 겹치지 않게 한다.
function billingMatchRange(text, info) {
  let start = info.matchStart;
  let end = info.matchEnd;
  if (start > 0 && text[start - 1] === "(" && text[end] === ")") {
    start -= 1;
    end += 1;
  }
  return { start, end };
}

function billingTidy(text) {
  return String(text)
    .replace(/\s*·\s*·\s*/g, " · ")
    .replace(/\(\s*\)/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/^[\s·]+|[\s·]+$/g, "");
}

// 목록에서 메모를 보여 줄 때는 정산 문구를 따로 안내하므로 본문에서 덜어 낸다.
function billingMemoText(memo, info) {
  const text = String(memo || "");
  if (!info || typeof info.matchStart !== "number") return text;
  const { start, end } = billingMatchRange(text, info);
  return billingTidy(text.slice(0, start) + text.slice(end));
}

// 정산/되돌리기 뒤에 메모에 남길 문구. 카드 이름 같은 앞뒤 메모는 그대로 둔다.
function billingMemoAfter(memo, info, toSettled) {
  const text = String(memo || "");
  const discount = Number(info.discount).toLocaleString("ko-KR");
  const tag = toSettled
    ? `[정산완료: 원금 ${Number(info.orig).toLocaleString("ko-KR")}원 | 할인 ${discount}원]`
    : `[할인예상: ${discount}원 | 실청구 ${Number(info.net).toLocaleString("ko-KR")}원]`;
  if (typeof info.matchStart !== "number") return billingTidy(text ? `${text} · ${tag}` : tag);
  const { start, end } = billingMatchRange(text, info);
  return billingTidy(text.slice(0, start) + tag + text.slice(end));
}

function budgetMonthBar(year, selectedMonth) {
  return `
    <div class="budget-months" role="tablist" aria-label="${year}년 월 선택">
      ${BUDGET_MONTHS.map(month => `
        <button type="button" role="tab" class="budget-month${month === selectedMonth ? " on" : ""}"
          data-budget-month="${month}" aria-selected="${month === selectedMonth}">${month}월</button>
      `).join("")}
    </div>`;
}

// 내역이 많아 화면이 길어지지 않게 최근 5개만 보여 주고, 나머지는 '전체 보기'로 펼친다.
const BUDGET_LIST_LIMIT = 5;
// 목록을 펼쳐 둔 상태. 같은 달을 다시 그릴 때(수정·삭제 뒤)는 펼친 상태를 유지하고, 달을 바꾸면 접는다.
const budgetListState = { month: null, open: { pending: false, expense: false, income: false }, day: null, filter: "all" };

function budgetResetListState(selectedMonth) {
  if (budgetListState.month === selectedMonth) return;
  budgetListState.month = selectedMonth;
  budgetListState.open = { pending: false, expense: false, income: false };
  budgetListState.day = null;
  budgetListState.filter = "all";
}

// 달력 칸에 들어가는 짧은 금액 표기: 1만 이상은 '18.8만', 그 아래는 '5,810'
function budgetCompactWon(value) {
  const n = Math.abs(Number(value) || 0);
  if (n >= 100000000) {
    const eok = n / 100000000;
    return `${eok >= 10 ? Math.round(eok) : Math.round(eok * 10) / 10}억`;
  }
  if (n >= 10000) {
    const man = n / 10000;
    const shown = man >= 100 ? Math.round(man) : Math.round(man * 10) / 10;
    return `${shown}만`;
  }
  return Math.round(n).toLocaleString("ko-KR");
}

// 달력 아래에 펼쳐지는 그 날의 수입·지출 내역
function budgetDayPanel(dayKey, year, month, monthRows, filter) {
  const dayNumber = Number(String(dayKey).slice(8, 10));
  const weekday = ["일", "월", "화", "수", "목", "금", "토"][new Date(year, month - 1, dayNumber).getDay()];
  const items = monthRows
    .filter(item => String(item.transaction_date || "").slice(0, 10) === dayKey)
    .filter(item => filter === "income" ? item.type === "income" : filter === "expense" ? item.type === "expense" : true)
    .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
  let sumIn = 0;
  let sumOut = 0;
  items.forEach(item => {
    if (item.type === "income") { if (item.is_received) sumIn += Number(item.amount || 0); }
    else if (item.type === "expense") sumOut += Number(item.amount || 0);
  });
  const what = filter === "income" ? "수입" : filter === "expense" ? "지출" : "수입·지출";
  const rowsHtml = items.length
    ? items.map(item => budgetItemRow(item, { day: true })).join("")
    : `<p class="budget-empty">이 날은 ${what} 내역이 없어.</p>`;
  return `
    <div class="budget-day-panel" data-budget-day-panel="${dayKey}">
      <div class="budget-day-head">
        <div class="budget-day-when">
          <strong>${month}월 ${dayNumber}일 (${weekday})</strong>
          <div class="budget-day-sum">
            ${filter !== "expense" ? `<span class="cal-in">수입 +${budgetWon(sumIn)}</span>` : ""}
            ${filter !== "income" ? `<span class="cal-out">지출 -${budgetWon(sumOut)}</span>` : ""}
            <span class="budget-day-count">${items.length}건</span>
          </div>
        </div>
        <button type="button" class="budget-day-close" data-budget-day-close>닫기</button>
      </div>
      <div class="budget-list">${rowsHtml}</div>
    </div>`;
}

function budgetCalendarCard(year, month, yearRows, todayString) {
  const ym = `${year}-${String(month).padStart(2, "0")}`;
  const filter = budgetListState.filter === "income" || budgetListState.filter === "expense" ? budgetListState.filter : "all";
  const startWd = new Date(year, month - 1, 1).getDay();
  const lastDay = new Date(year, month, 0).getDate();
  const daily = {};
  yearRows.forEach(item => {
    const key = String(item.transaction_date || "").slice(0, 10);
    if (!key || key.slice(0, 7) !== ym) return;
    if (!daily[key]) daily[key] = { income: 0, expense: 0 };
    if (item.type === "expense") daily[key].expense += Number(item.amount || 0);
    else if (item.type === "income" && item.is_received) daily[key].income += Number(item.amount || 0);
  });

  const wds = ["일", "월", "화", "수", "목", "금", "토"];
  let cells = wds.map((w, index) => `<div class="bcal-wd${index === 0 ? " sun" : index === 6 ? " sat" : ""}">${w}</div>`).join("");
  for (let b = 0; b < startWd; b += 1) cells += '<div class="bcal-day empty" aria-hidden="true"></div>';
  for (let d = 1; d <= lastDay; d += 1) {
    const key = `${ym}-${String(d).padStart(2, "0")}`;
    const sum = daily[key] || { income: 0, expense: 0 };
    const showIn = filter !== "expense" && sum.income > 0;
    const showOut = filter !== "income" && sum.expense > 0;
    const selected = budgetListState.day === key;
    const cls = `bcal-day${key === todayString ? " is-today" : ""}${selected ? " on" : ""}`;
    cells += `<button type="button" class="${cls}" data-budget-day="${key}" aria-pressed="${selected ? "true" : "false"}"
        aria-label="${month}월 ${d}일${sum.income ? ` 수입 ${budgetWon(sum.income)}` : ""}${sum.expense ? ` 지출 ${budgetWon(sum.expense)}` : ""}">
        <span class="bcal-num">${d}</span>
        ${showIn ? `<span class="bcal-amt in">+${budgetCompactWon(sum.income)}</span>` : ""}
        ${showOut ? `<span class="bcal-amt out">-${budgetCompactWon(sum.expense)}</span>` : ""}
      </button>`;
  }
  const tail = (startWd + lastDay) % 7;
  if (tail) for (let e = 0; e < 7 - tail; e += 1) cells += '<div class="bcal-day empty" aria-hidden="true"></div>';

  const filterChip = (value, label, tone = "") =>
    `<button type="button" class="budget-chip${filter === value ? ` on${tone ? ` ${tone}` : ""}` : ""}" data-budget-filter="${value}" aria-pressed="${filter === value ? "true" : "false"}">${label}</button>`;

  const monthRows = yearRows.filter(item => String(item.transaction_date || "").slice(0, 7) === ym);
  return `
    <section class="card budget-cal" id="budgetCalendar">
      <div class="bcal-head">
        <button type="button" class="bcal-nav" data-budget-shift="-1" aria-label="이전 달"${month <= 1 ? " disabled" : ""}>‹</button>
        <div class="bcal-title"><b>📅 ${year}년 ${month}월</b>
          <span>수입<i class="bcal-legend-dot in"></i>· 지출<i class="bcal-legend-dot out"></i></span></div>
        <button type="button" class="bcal-nav" data-budget-shift="1" aria-label="다음 달"${month >= 12 ? " disabled" : ""}>›</button>
      </div>
      <div class="bcal-filters">${filterChip("all", "전체")}${filterChip("income", "수입", "in")}${filterChip("expense", "지출", "out")}</div>
      <div class="bcal-grid">${cells}</div>
      ${budgetListState.day && String(budgetListState.day).slice(0, 7) === ym ? budgetDayPanel(budgetListState.day, year, month, monthRows, filter) : ""}
    </section>`;
}

// 지출·수입 내역 카드: 처음엔 접혀 있고 헤더를 누르면 펼쳐진다.
function budgetSectionCard(key, { title, countHtml, items, rowMarkup, emptyHtml, headExtra = "", sectionId = "" }) {
  const open = !!budgetListState.open[key];
  const bodyId = `budgetSecBody-${key}`;
  const rows = items.length ? items.map(item => rowMarkup(item)).join("") : emptyHtml;
  return `
    <section class="card budget-sec"${sectionId ? ` id="${sectionId}"` : ""}>
      <div class="budget-card-head budget-sec-head">
        <button type="button" class="budget-sec-toggle" data-budget-sec-toggle="${key}" aria-controls="${bodyId}" aria-expanded="${open ? "true" : "false"}">
          <h2>${title}</h2>
          <span class="budget-income-count">${countHtml}</span>
          <span class="budget-sec-arrow" aria-hidden="true">${open ? "▾" : "▸"}</span>
        </button>
        ${headExtra}
      </div>
      <div class="budget-sec-body" id="${bodyId}"${open ? "" : " hidden"}>${rows}</div>
    </section>`;
}

function budgetCollapsibleList(key, items, rowMarkup) {
  if (!items.length) return "";
  const head = items.slice(0, BUDGET_LIST_LIMIT).map(rowMarkup).join("");
  if (items.length <= BUDGET_LIST_LIMIT) {
    return `<div class="budget-list" data-budget-list="${key}">${head}</div>`;
  }
  const extraId = `budgetExtra-${key}`;
  const open = !!budgetListState.open[key];
  const rest = items.slice(BUDGET_LIST_LIMIT).map(rowMarkup).join("");
  return `
    <div class="budget-list" data-budget-list="${key}">
      ${head}
      <div class="budget-list-extra" id="${extraId}" data-budget-extra${open ? "" : " hidden"}>${rest}</div>
    </div>
    <button type="button" class="budget-more" data-budget-more="${key}" data-total="${items.length}"
      aria-controls="${extraId}" aria-expanded="${open ? "true" : "false"}">${open ? "접기 (최근 5개만 보기) ▴" : `전체 보기 (${items.length}건) ▾`}</button>`;
}

function budgetPendingRow(item) {
  return `
    <div class="budget-item">
      <div class="budget-item-main">
        <strong>${esc(item.title)}</strong>
        <p>${esc(item.category)} · ${budgetWon(item.amount)} · ${esc(item.expected_date || item.transaction_date)}</p>
      </div>
      <div class="budget-item-side">
        <div class="budget-item-acts">
          <button type="button" class="budget-edit" data-edit-income="${esc(item.id)}" aria-label="수정">✏️</button>
          <button type="button" class="budget-receive" data-receive-income="${esc(item.id)}">입금 완료</button>
        </div>
      </div>
    </div>`;
}

function budgetBillingLine(item, billing) {
  if (!billing) return "";
  if (billing.settled) {
    return `
        <div class="budget-billing is-settled">
          <span class="budget-billing-note">원금 ${budgetWon(billing.orig)} · 할인 -${budgetWon(billing.discount)}</span>
          <button type="button" class="budget-settle is-settled" data-settle-expense="${esc(item.id)}"
            aria-label="정산을 풀고 원래 결제 금액으로 되돌리기">✅ 정산완료</button>
        </div>`;
  }
  return `
        <div class="budget-billing">
          <span class="budget-billing-note">예상 실청구 ${budgetWon(billing.net)} · 할인 -${budgetWon(billing.discount)}</span>
          <button type="button" class="budget-settle" data-settle-expense="${esc(item.id)}"
            aria-label="카드사에서 확인한 실청구 금액으로 정산">☑️ 실청구 정산</button>
        </div>`;
}

function budgetItemRow(item, opts) {
  const isIncome = item.type === "income";
  const isDay = !!(opts && opts.day);
  const billing = isIncome ? null : parseBillingDiscount(item.amount, item.memo);
  const memoText = billing ? billingMemoText(item.memo, billing) : (item.memo || "");
  return `
    <div class="budget-item">
      <div class="budget-item-main">
        <strong>${isDay ? `<span class="bcal-badge ${isIncome ? "in" : "out"}">${isIncome ? "수입" : "지출"}</span>` : ""}${esc(item.title)}</strong>
        <p>${esc(item.category)} · ${esc(item.transaction_date)}${isIncome ? (item.is_received ? " · 입금됨" : " · 예정") : ""}${memoText ? ` · ${esc(memoText)}` : ""}</p>
        ${budgetBillingLine(item, billing)}
      </div>
      <div class="budget-item-side">
        <strong class="${isDay ? (isIncome ? "cal-in" : "cal-out") : (isIncome ? "budget-income" : "budget-expense")}">${isIncome ? "+" : "-"}${budgetWon(item.amount)}</strong>
        <div class="budget-item-acts">
          <button type="button" class="budget-edit" data-edit-${isIncome ? "income" : "expense"}="${esc(item.id)}" aria-label="수정">✏️</button>
          <button type="button" class="budget-del" data-delete-${isIncome ? "income" : "expense"}="${esc(item.id)}">삭제</button>
        </div>
      </div>
    </div>`;
}

async function openBudget(monthParam) {
  tabSubs.money = "budget";
  if (!currentFamilyId) {
    alert("가족 공간을 확인할 수 없어요.");
    return;
  }

  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    alert("로그인이 필요해요.");
    return;
  }

  const { data: settings, error: settingsError } = await supabase
    .from("budget_settings")
    .select("*")
    .eq("family_id", currentFamilyId)
    .maybeSingle();

  if (settingsError) {
    alert("가계부 설정을 불러오지 못했어요: " + settingsError.message);
    return;
  }

  const now = new Date();
  const year = now.getFullYear();
  // 한 달 예산은 1,897,090원. 설정 행이 없거나 예전 값(2070000·1771333·1775333·1777090)이 남아 있으면 아래에서 1,897,090원으로 맞춘다.
  const monthlyBudget = BUDGET_MONTHLY_FALLBACK;
  const requestedMonth = Number(monthParam);
  const selectedMonth = Number.isFinite(requestedMonth) && requestedMonth >= 1 && requestedMonth <= 12
    ? Math.round(requestedMonth)
    : now.getMonth() + 1;

  // 설정 행이 없으면 한 달 예산(1,897,090원)·초기잔액 0으로 만들어 두고,
  // 예전 1년 예산 값(2070000)이나 지난 값(1771333·1775333·1777090)이 남아 있으면 1,897,090원으로 고친다.
  const budgetSettingsPayload = { monthly_budget: monthlyBudget, initial_balance: 0 };
  const needsSettingsFix = !settings ||
    Number(settings.monthly_budget) !== monthlyBudget ||
    Number(settings.initial_balance ?? 0) !== 0;

  if (needsSettingsFix) {
    try {
      if (settings) {
        await supabase
          .from("budget_settings")
          .update(budgetSettingsPayload)
          .eq("family_id", currentFamilyId);
      } else {
        const { error: upsertError } = await supabase
          .from("budget_settings")
          .upsert({
            family_id: currentFamilyId,
            budget_year: year,
            ...budgetSettingsPayload
          }, { onConflict: "family_id" });

        // family_id 고유 제약이 없는 표라면 upsert가 막히니 새 줄로 넣어 본다.
        if (upsertError) {
          await supabase
            .from("budget_settings")
            .insert({
              family_id: currentFamilyId,
              budget_year: year,
              ...budgetSettingsPayload
            });
        }
      }
    } catch (error) {
      // 설정을 못 고쳐도 화면은 한 달 예산 1,897,090원으로 그대로 동작한다.
    }
  }

  const { data: transactions, error: transactionError } = await supabase
    .from("budget_transactions")
    .select("*")
    .eq("family_id", currentFamilyId)
    .gte("transaction_date", `${year}-01-01`)
    .lt("transaction_date", `${year + 1}-01-01`)
    .order("transaction_date", { ascending: false });

  if (transactionError) {
    alert("수입·지출 내역을 불러오지 못했어요: " + transactionError.message);
    return;
  }

  const rows = transactions || [];
  // 최신 날짜가 먼저 오게 해서 '최근 5개'가 항상 가장 최근 내역이 되게 한다.
  rows.sort((a, b) => String(b.transaction_date || "").localeCompare(String(a.transaction_date || "")));
  const { start: monthStart, end: monthEnd } = budgetMonthRange(year, selectedMonth);
  const monthMax = budgetMonthEnd(year, selectedMonth);
  const inMonth = item => item.transaction_date >= monthStart && item.transaction_date < monthEnd;

  const monthRows = rows.filter(inMonth);
  const monthExpenses = monthRows.filter(item => item.type === "expense");
  const monthIncomes = monthRows.filter(item => item.type === "income" && item.is_received);
  const monthExpense = monthExpenses.reduce((sum, item) => sum + Number(item.amount), 0);
  const monthIncome = monthIncomes.reduce((sum, item) => sum + Number(item.amount), 0);
  const remaining = monthlyBudget - monthExpense;
  const usedPercent = monthlyBudget > 0
    ? Math.min(100, Math.round((monthExpense / monthlyBudget) * 100))
    : (monthExpense > 0 ? 100 : 0);

  const yearExpense = rows
    .filter(item => item.type === "expense")
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const yearIncome = rows
    .filter(item => item.type === "income" && item.is_received)
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const pendingIncomes = rows.filter(item => item.type === "income" && !item.is_received);

  const todayString = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")
  ].join("-");
  const defaultDate = selectedMonth === now.getMonth() + 1 && year === now.getFullYear()
    ? todayString
    : monthStart;

  // 달을 바꾸면 목록은 다시 최근 5개만 보이게 접는다.
  budgetResetListState(selectedMonth);

  app.innerHTML = `
    <main class="shell" data-page="budget">
      ${appHeader("money")}
      <button class="back-button" id="budgetBack">← 홈으로</button>
      ${subNav("money", "budget")}

      <header class="page-header">
        <div class="eyebrow">JEONG FAMILY BUDGET</div>
        <h1>💰 정가네 가계부</h1>
        <p>${year}년 · 한 달 예산으로 보는 우리 집 살림</p>
      </header>

      <section class="card budget-summary">
        ${budgetMonthBar(year, selectedMonth)}

        <div class="eyebrow">MONTHLY BUDGET</div>
        <h2 class="budget-title">${selectedMonth}월 한 달 예산</h2>
        <h1 class="budget-amount">${budgetWon(monthlyBudget)}</h1>

        <div class="budget-bar${remaining < 0 ? " over" : ""}">
          <i style="width:${usedPercent}%"></i>
        </div>
        <p class="budget-usage">
          ${budgetWon(monthExpense)} 썼어요 · ${usedPercent}% 사용
        </p>

        <div class="budget-figures">
          <div>
            <span>${selectedMonth}월 쓴 금액</span>
            <strong>${budgetWon(monthExpense)}</strong>
          </div>
          <div>
            <span>${selectedMonth}월 남은 예산</span>
            <strong class="${remaining < 0 ? "budget-expense" : "budget-remaining"}">${budgetWon(remaining)}</strong>
          </div>
          <button type="button" class="budget-figure-btn" data-income-list aria-controls="incomeHistory" aria-label="${selectedMonth}월 수익 목록 보기">
            <span>${selectedMonth}월 들어온 수입 <em class="budget-figure-go">목록 보기 ›</em></span>
            <strong class="budget-income">+${budgetWon(monthIncome)}</strong>
          </button>
        </div>

        ${remaining < 0
          ? `<p class="budget-over">이번 달은 한 달 예산을 ${budgetWon(Math.abs(remaining))} 넘었어요.</p>`
          : ""}
      </section>

      <section class="card budget-year">
        <div class="budget-year-row">
          <div>
            <span>${year}년 총 지출</span>
            <strong>${budgetWon(yearExpense)}</strong>
          </div>
          <div>
            <span>${year}년 총 수입</span>
            <strong class="budget-income">+${budgetWon(yearIncome)}</strong>
          </div>
        </div>
      </section>

      ${budgetCalendarCard(year, selectedMonth, rows, todayString)}

      ${pendingIncomes.length ? `
        <section class="card">
          <h2>💵 들어올 수입</h2>
          ${budgetCollapsibleList("pending", pendingIncomes, budgetPendingRow)}
        </section>
      ` : ""}

      ${budgetSectionCard("expense", {
        title: `🧾 ${selectedMonth}월 지출 내역`,
        countHtml: `${monthExpenses.length}건 · ${budgetWon(monthExpense)}`,
        items: monthExpenses,
        rowMarkup: budgetItemRow,
        emptyHtml: `<p class="budget-empty">아직 등록된 지출이 없어. 이 달의 한 달 예산은 ${budgetWon(monthlyBudget)}이야.</p>`
      })}

      ${budgetSectionCard("income", {
        title: `💰 ${selectedMonth}월 수입 내역`,
        countHtml: `${monthIncomes.length}건 · <strong class="budget-income">+${budgetWon(monthIncome)}</strong>`,
        items: monthIncomes,
        rowMarkup: budgetItemRow,
        emptyHtml: `<p class="budget-empty">아직 등록된 수입이 없어. 위 <b>＋ 수익 추가</b>로 첫 수익을 적어 보자.</p>`,
        headExtra: `<button type="button" class="budget-income-add" data-income-add>＋ 수익 추가</button>`,
        sectionId: "incomeHistory"
      })}

      ${budgetCategoryCard(selectedMonth, monthExpense, monthlyBudget, monthExpenses)}

      <section class="card">
        <details class="budget-form-wrap" open>
          <summary>➕ ${selectedMonth}월 지출 기록하기</summary>
          <form id="expenseForm" class="budget-form">
            <label>지출 항목</label>
            <select id="expenseCategory" required>
              <option value="">항목 선택</option>
              <option value="주거비">주거비</option>
              <option value="관리비·가스">관리비·가스</option>
              <option value="보험료">보험료</option>
              <option value="통신비">통신비</option>
              <option value="청약">청약</option>
              <option value="식비·생필품">식비·생필품</option>
              <option value="OTT">OTT</option>
              <option value="보육료">보육료</option>
              <option value="교육비">교육비</option>
              <option value="장난감·준비물">장난감·준비물</option>
              <option value="의료비">의료비</option>
              <option value="대출금">대출금</option>
              <option value="비상금 사용">비상금 사용</option>
              <option value="구매평">구매평</option>
              <option value="기타">기타</option>
            </select>

            <label>상세 내용</label>
            <input id="expenseTitle" type="text" placeholder="예: 마트 장보기, 아파트 대출" required>

            <label>결제 금액</label>
            <input id="expenseAmount" type="number" min="1" placeholder="예: 85000" required>

            <label>결제일</label>
            <input id="expenseDate" type="date" value="${defaultDate}" min="${monthStart}" max="${monthMax}" required>

            <label>메모 (선택)</label>
            <input id="expenseMemo" type="text" placeholder="추가로 기록할 내용">

            <p class="budget-edit-note" hidden></p>
            <button type="submit">지출 저장하기</button>
          </form>
        </details>
      </section>

      <section class="card">
        <details class="budget-form-wrap">
          <summary>➕ ${selectedMonth}월 수입 기록하기</summary>
          <form id="incomeForm" class="budget-form">
            <label>수입 종류</label>
            <select id="incomeCategory" required>
              <option value="">수입 종류 선택</option>
              <option value="기프티콘 판매">기프티콘 판매</option>
              <option value="앱테크">앱테크</option>
              <option value="공모주">공모주</option>
              <option value="기타 수입">기타 수입</option>
            </select>

            <label>상세 내용</label>
            <input id="incomeTitle" type="text" placeholder="예: 기프티콘 판매, 공모주 수익" required>

            <label>수입 금액</label>
            <input id="incomeAmount" type="number" min="1" placeholder="예: 15000" required>

            <label>입금일</label>
            <input id="incomeDate" type="date" value="${defaultDate}" min="${monthStart}" max="${monthMax}" required>

            <label>메모 (선택)</label>
            <input id="incomeMemo" type="text" placeholder="추가로 기록할 내용">

            <p class="budget-edit-note" hidden></p>
            <button type="submit">수입 저장하기</button>
          </form>
        </details>
      </section>

      <section class="card">
        <details class="budget-form-wrap">
          <summary>💵 들어올 수당 등록 (아동수당·부모급여 등)</summary>
          <form id="allowanceForm" class="budget-form">
            <label>수당 이름</label>
            <input id="allowanceTitle" type="text" placeholder="예: 아동수당" required>

            <label>예정 금액</label>
            <input id="allowanceAmount" type="number" min="1" placeholder="예: 300000" required>

            <label>입금 예정일</label>
            <input id="allowanceDate" type="date" value="${defaultDate}" min="${monthStart}" max="${monthMax}" required>

            <label>메모 (선택)</label>
            <input id="allowanceMemo" type="text" placeholder="예: 매월 지급">

            <button type="submit">수당 등록하기</button>
          </form>
        </details>
      </section>
    </main>
  `;

  document.querySelector("#budgetBack").onclick = renderHome;

  document.querySelectorAll("[data-budget-month]").forEach(button => {
    button.onclick = () => openBudget(Number(button.dataset.budgetMonth));
  });

  // 달력 — 이전/다음 달, 날짜 탭 상세, 수입/지출 필터
  document.querySelectorAll("[data-budget-shift]").forEach(button => {
    button.onclick = () => {
      const next = selectedMonth + Number(button.dataset.budgetShift);
      if (next < 1 || next > 12) return;
      openBudget(next);
    };
  });
  document.querySelectorAll("[data-budget-day]").forEach(button => {
    button.onclick = () => {
      const key = button.dataset.budgetDay;
      budgetListState.day = budgetListState.day === key ? null : key;
      openBudget(selectedMonth);
    };
  });
  document.querySelectorAll("[data-budget-day-close]").forEach(button => {
    button.onclick = () => {
      budgetListState.day = null;
      openBudget(selectedMonth);
    };
  });
  document.querySelectorAll("[data-budget-filter]").forEach(button => {
    button.onclick = () => {
      budgetListState.filter = button.dataset.budgetFilter;
      openBudget(selectedMonth);
    };
  });

  // 지출·수입 내역 카드 접기/펼치기 — 화면을 다시 그리지 않고 본문만 여닫는다.
  document.querySelectorAll("[data-budget-sec-toggle]").forEach(button => {
    button.onclick = () => {
      const key = button.dataset.budgetSecToggle;
      const body = window.document.querySelector(`#budgetSecBody-${key}`);
      if (!body) return;
      const open = button.getAttribute("aria-expanded") === "true";
      body.hidden = open;
      budgetListState.open[key] = !open;
      button.setAttribute("aria-expanded", open ? "false" : "true");
      const arrow = button.querySelector(".budget-sec-arrow");
      if (arrow) arrow.textContent = open ? "▸" : "▾";
    };
  });

  // '전체 보기 / 접기' — 화면을 다시 그리지 않고 목록만 펼치거나 접는다.
  document.querySelectorAll("[data-budget-more]").forEach(button => {
    button.onclick = () => {
      const key = button.dataset.budgetMore;
      const list = document.querySelector(`[data-budget-list="${key}"]`);
      const extra = list && list.querySelector("[data-budget-extra]");
      if (!extra) return;
      const open = button.getAttribute("aria-expanded") === "true";
      extra.hidden = open;
      budgetListState.open[key] = !open;
      button.setAttribute("aria-expanded", open ? "false" : "true");
      button.textContent = open
        ? `전체 보기 (${button.dataset.total}건) ▾`
        : "접기 (최근 5개만 보기) ▴";
    };
  });

  // 수입 카드를 누르면 입력 폼 대신 그 달 수익 목록으로 바로 이동한다.
  const incomeHistory = document.querySelector("#incomeHistory");
  const incomeListButton = document.querySelector("[data-income-list]");
  const highlightCard = (card) => {
    if (!card) return;
    card.classList.add("is-focus");
    setTimeout(() => card.classList.remove("is-focus"), 2400);
  };

  if (incomeListButton && incomeHistory) {
    incomeListButton.onclick = () => {
      // 접혀 있으면 수입 내역을 펼친 뒤 그 카드로 이동한다.
      const incomeBody = incomeHistory.querySelector("#budgetSecBody-income");
      const incomeToggle = incomeHistory.querySelector("[data-budget-sec-toggle='income']");
      if (incomeBody && incomeBody.hidden) {
        incomeBody.hidden = false;
        budgetListState.open.income = true;
        if (incomeToggle) {
          incomeToggle.setAttribute("aria-expanded", "true");
          const arrow = incomeToggle.querySelector(".budget-sec-arrow");
          if (arrow) arrow.textContent = "▾";
        }
      }
      highlightCard(incomeHistory);
      if (typeof incomeHistory.scrollIntoView === "function") {
        incomeHistory.scrollIntoView({ block: "start", behavior: "smooth" });
      }
    };
  }

  document.querySelectorAll("[data-income-add]").forEach(button => {
    button.onclick = () => {
      const form = document.querySelector("#incomeForm");
      const wrap = form && form.closest("details");
      if (!form) return;
      if (wrap) wrap.open = true;
      highlightCard((wrap && wrap.closest(".card")) || incomeHistory);
      if (typeof form.scrollIntoView === "function") {
        form.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      document.querySelector("#incomeTitle").focus();
    };
  });

  // ✏️ 연필: 그 내역의 값으로 입력 폼을 채우고 '수정 저장'으로 바꿔 둔다.
  const beginEdit = item => {
    const isIncome = item.type === "income";
    const form = document.querySelector(isIncome ? "#incomeForm" : "#expenseForm");
    const categorySelect = document.querySelector(isIncome ? "#incomeCategory" : "#expenseCategory");
    const dateInput = document.querySelector(isIncome ? "#incomeDate" : "#expenseDate");
    if (!form || !categorySelect || !dateInput) return;

    if (item.category && ![...categorySelect.options].some(option => option.value === item.category)) {
      const option = document.createElement("option");
      option.value = item.category;
      option.textContent = item.category;
      categorySelect.appendChild(option);
    }
    categorySelect.value = item.category || "";
    document.querySelector(isIncome ? "#incomeTitle" : "#expenseTitle").value = item.title || "";
    document.querySelector(isIncome ? "#incomeAmount" : "#expenseAmount").value = item.amount ?? "";
    document.querySelector(isIncome ? "#incomeMemo" : "#expenseMemo").value = item.memo || "";

    const itemDate = String(item.transaction_date || "").slice(0, 10);
    if (itemDate) {
      // 다른 달에 잡힌 예정 수입도 그 날짜 그대로 고칠 수 있게 범위를 넓힌다.
      if (itemDate < dateInput.min) dateInput.min = `${year}-01-01`;
      if (itemDate > dateInput.max) dateInput.max = `${year}-12-31`;
      dateInput.value = itemDate;
    }

    form.dataset.editId = item.id;
    form.dataset.editReceived = item.is_received === false ? "0" : "1";

    const note = form.querySelector(".budget-edit-note");
    if (note) {
      note.hidden = false;
      note.innerHTML = `✏️ <strong>${esc(item.title)}</strong> 내역을 고치는 중이야.
        <button type="button" class="budget-edit-cancel">수정 취소</button>`;
      note.querySelector(".budget-edit-cancel").onclick = () => openBudget(selectedMonth);
    }
    form.querySelector("button[type='submit']").textContent = "수정 저장";

    const wrap = form.closest("details");
    if (wrap) wrap.open = true;
    if (typeof form.scrollIntoView === "function") {
      form.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  };

  document.querySelectorAll("[data-edit-expense]").forEach(button => {
    button.onclick = () => {
      const item = rows.find(row => String(row.id) === button.dataset.editExpense);
      if (item) beginEdit(item);
    };
  });

  document.querySelectorAll("[data-edit-income]").forEach(button => {
    button.onclick = () => {
      const item = rows.find(row => String(row.id) === button.dataset.editIncome);
      if (item) beginEdit(item);
    };
  });

  const deleteRow = async (type, id) => {
    if (!confirm(type === "expense" ? "이 지출 내역을 삭제할까? 삭제하면 되돌릴 수 없어." : "이 수입 내역을 삭제할까? 삭제하면 되돌릴 수 없어.")) return;

    const { error } = await supabase
      .from("budget_transactions")
      .delete()
      .eq("id", id)
      .eq("family_id", currentFamilyId)
      .eq("type", type);

    if (error) {
      alert("내역을 삭제하지 못했어요: " + error.message);
      return;
    }

    alert("내역을 삭제했어.");
    openBudget(selectedMonth);
  };

  document.querySelectorAll("[data-delete-expense]").forEach(button => {
    button.onclick = () => deleteRow("expense", button.dataset.deleteExpense);
  });

  document.querySelectorAll("[data-delete-income]").forEach(button => {
    button.onclick = () => deleteRow("income", button.dataset.deleteIncome);
  });

  // ☑️ 실청구 정산 / ✅ 정산완료 — 카드사에서 확인한 실청구 금액으로 바꾸고, 다시 누르면 원금으로 되돌린다.
  document.querySelectorAll("[data-settle-expense]").forEach(button => {
    button.onclick = async () => {
      const item = rows.find(row => String(row.id) === button.dataset.settleExpense);
      if (!item) return;
      const billing = parseBillingDiscount(item.amount, item.memo);
      if (!billing) {
        alert("청구할인 금액을 메모에서 읽지 못했어요. 메모를 확인해 줘.");
        return;
      }

      const toSettled = !billing.settled;
      const message = toSettled
        ? `실청구 금액 ${budgetWon(billing.net)}으로 정산할까? (원금 ${budgetWon(billing.orig)}, 할인 -${budgetWon(billing.discount)})`
        : `원래 결제 금액 ${budgetWon(billing.orig)}으로 되돌릴까?`;
      if (!confirm(message)) return;

      const { error } = await supabase
        .from("budget_transactions")
        .update({
          amount: toSettled ? billing.net : billing.orig,
          memo: billingMemoAfter(item.memo, billing, toSettled)
        })
        .eq("id", item.id)
        .eq("family_id", currentFamilyId)
        .eq("type", "expense");

      if (error) {
        alert("실청구 정산에 실패했어요: " + error.message);
        return;
      }

      openBudget(selectedMonth);
    };
  });

  document.querySelectorAll("[data-receive-income]").forEach(button => {
    button.onclick = async () => {
      if (!confirm("이 수당이 실제로 입금됐어?")) return;

      const { error } = await supabase
        .from("budget_transactions")
        .update({
          is_received: true,
          received_date: todayString,
          transaction_date: todayString
        })
        .eq("id", button.dataset.receiveIncome)
        .eq("family_id", currentFamilyId);

      if (error) {
        alert("입금 완료 처리에 실패했어요: " + error.message);
        return;
      }

      alert("입금 완료! 이번 달 수입에 반영했어.");
      openBudget(selectedMonth);
    };
  });

  document.querySelector("#expenseForm").onsubmit = async (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const editId = form.dataset.editId;
    const category = document.querySelector("#expenseCategory").value;
    const title = document.querySelector("#expenseTitle").value.trim();
    const amount = Number(document.querySelector("#expenseAmount").value);
    const transactionDate = document.querySelector("#expenseDate").value;
    const memo = document.querySelector("#expenseMemo").value.trim();

    if (!category || !title || amount <= 0 || !transactionDate) {
      alert("지출 항목, 내용, 금액, 결제일을 확인해 줘.");
      return;
    }

    if (!editId && (transactionDate < monthStart || transactionDate > monthMax)) {
      alert(`${selectedMonth}월에 해당하는 결제일을 입력해 줘.`);
      return;
    }

    if (editId) {
      const { error } = await supabase
        .from("budget_transactions")
        .update({
          category,
          title,
          amount,
          transaction_date: transactionDate,
          memo: memo || null
        })
        .eq("id", editId)
        .eq("family_id", currentFamilyId)
        .eq("type", "expense");

      if (error) {
        alert("지출을 수정하지 못했어요: " + error.message);
        return;
      }

      alert("지출 내역을 수정했어!");
      openBudget(selectedMonth);
      return;
    }

    const { error } = await supabase
      .from("budget_transactions")
      .insert({
        family_id: currentFamilyId,
        type: "expense",
        category,
        title,
        amount,
        transaction_date: transactionDate,
        is_received: true,
        memo: memo || null
      });

    if (error) {
      alert("지출을 저장하지 못했어요: " + error.message);
      return;
    }

    alert("지출이 저장됐어!");
    openBudget(selectedMonth);
  };

  document.querySelector("#incomeForm").onsubmit = async (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const editId = form.dataset.editId;
    const category = document.querySelector("#incomeCategory").value;
    const title = document.querySelector("#incomeTitle").value.trim();
    const amount = Number(document.querySelector("#incomeAmount").value);
    const transactionDate = document.querySelector("#incomeDate").value;
    const memo = document.querySelector("#incomeMemo").value.trim();

    if (!category || !title || amount <= 0 || !transactionDate) {
      alert("수입 종류, 내용, 금액, 입금일을 확인해 줘.");
      return;
    }

    if (!editId && (transactionDate < monthStart || transactionDate > monthMax)) {
      alert(`${selectedMonth}월에 해당하는 입금일을 입력해 줘.`);
      return;
    }

    if (editId) {
      const wasReceived = form.dataset.editReceived !== "0";
      const patch = {
        category,
        title,
        amount,
        transaction_date: transactionDate,
        memo: memo || null
      };
      if (wasReceived) {
        patch.is_received = true;
        patch.received_date = transactionDate;
        patch.expected_date = null;
      } else {
        patch.is_received = false;
        patch.expected_date = transactionDate;
        patch.received_date = null;
      }

      const { error } = await supabase
        .from("budget_transactions")
        .update(patch)
        .eq("id", editId)
        .eq("family_id", currentFamilyId)
        .eq("type", "income");

      if (error) {
        alert("수입을 수정하지 못했어요: " + error.message);
        return;
      }

      alert("수입 내역을 수정했어!");
      openBudget(selectedMonth);
      return;
    }

    const { error } = await supabase
      .from("budget_transactions")
      .insert({
        family_id: currentFamilyId,
        type: "income",
        category,
        title,
        amount,
        transaction_date: transactionDate,
        is_received: true,
        received_date: transactionDate,
        memo: memo || null
      });

    if (error) {
      alert("수입을 저장하지 못했어요: " + error.message);
      return;
    }

    alert("수입이 저장됐어!");
    openBudget(selectedMonth);
  };

  document.querySelector("#allowanceForm").onsubmit = async (event) => {
    event.preventDefault();

    const title = document.querySelector("#allowanceTitle").value.trim();
    const amount = Number(document.querySelector("#allowanceAmount").value);
    const expectedDate = document.querySelector("#allowanceDate").value;
    const memo = document.querySelector("#allowanceMemo").value.trim();

    if (!title || amount <= 0 || !expectedDate) {
      alert("수당 이름, 금액, 입금 예정일을 확인해 줘.");
      return;
    }

    if (expectedDate < monthStart || expectedDate > monthMax) {
      alert(`${selectedMonth}월에 해당하는 입금 예정일을 입력해 줘.`);
      return;
    }

    const { error } = await supabase
      .from("budget_transactions")
      .insert({
        family_id: currentFamilyId,
        type: "income",
        category: "수당",
        title,
        amount,
        transaction_date: expectedDate,
        expected_date: expectedDate,
        received_date: null,
        is_received: false,
        memo: memo || null
      });

    if (error) {
      alert("수당을 등록하지 못했어요: " + error.message);
      return;
    }

    alert("수당을 등록했어!");
    openBudget(selectedMonth);
  };
}

// 예전 월별 화면 이름으로 들어오는 호출도 같은 화면으로 이어 준다.
async function openBudgetMonth(month) {
  return openBudget(month);
}
// ===== 카드 / 멤버십 관리 =====
async function openCardsMembership() {
  tabSubs.money = "cards";
  const key = "cards-memberships-v1";
  const data = await loadSection(key);
  if (data === undefined) return;

  let records = data || { cards: [], memberships: [] };
  records.cards = Array.isArray(records.cards) ? records.cards : [];
  records.memberships = Array.isArray(records.memberships) ? records.memberships : [];

  const currentDate = new Date();
  const currentMonth = monthKey(currentDate);
  const previousDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
  const previousMonth = monthKey(previousDate);

  const openCardIds = new Set();

  function money(value) {
    return Number(value || 0).toLocaleString("ko-KR");
  }

  function newId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function normalizeRecords() {
    records.cards.forEach(card => {
      card.benefits = Array.isArray(card.benefits) ? card.benefits : [];

      if (!Array.isArray(card.tiers) || !card.tiers.length) {
        const tierId = newId();
        card.tiers = [{ id: tierId, name: "기본 구간", amount: "" }];
        card.selectedTierId = tierId;
      }

      if (!card.tiers.some(tier => tier.id === card.selectedTierId)) {
        card.selectedTierId = card.tiers[0].id;
      }

      card.benefits.forEach(benefit => {
        benefit.capsByTier = benefit.capsByTier || {};
        benefit.usedByMonth = benefit.usedByMonth || {};

        const selectedTier = card.tiers.find(tier => tier.id === card.selectedTierId);
        if (
          selectedTier &&
          benefit.capsByTier[selectedTier.id] === undefined &&
          benefit.monthlyCap !== undefined
        ) {
          benefit.capsByTier[selectedTier.id] = benefit.monthlyCap;
        }

        Object.keys(benefit.usedByMonth).forEach(month => {
          if (month !== currentMonth && month !== previousMonth) {
            delete benefit.usedByMonth[month];
          }
        });
      });
    });
  }

  normalizeRecords();

  function getSelectedTier(card) {
    return card.tiers.find(tier => tier.id === card.selectedTierId) || card.tiers[0];
  }

  function getCap(benefit, tierId) {
    const value = benefit.capsByTier?.[tierId];
    return value === "" || value == null ? null : Number(value);
  }

  function getUsed(benefit, month) {
    return Number(benefit.usedByMonth?.[month] || 0);
  }

  function getRemaining(benefit, tierId, month) {
    const cap = getCap(benefit, tierId);
    if (cap === null) return null;
    return Math.max(0, cap - getUsed(benefit, month));
  }

  function getTotalUsed(month) {
    return records.cards.reduce((sum, card) =>
      sum + card.benefits.reduce((total, benefit) =>
        total + getUsed(benefit, month), 0
      ), 0
    );
  }

  function getMembershipTotal(month) {
    return records.memberships.reduce((sum, item) => {
      const fee = Number(item.monthlyFee || 0);
      return sum + (item.active !== false ? fee : 0);
    }, 0);
  }

  async function saveAndRender(message) {
    const ok = await saveSection(key, records);
    if (ok) {
      if (message) showMessage(message);
      render();
    }
  }

  function benefitRow(benefit, card) {
  const tier = getSelectedTier(card);
  const cap = getCap(benefit, tier.id);
  const used = getUsed(benefit, currentMonth);
  const remaining = getRemaining(benefit, tier.id, currentMonth);

  return `
    <details class="benefit-entry-row">
      <summary class="benefit-accordion-summary">
        <span class="benefit-accordion-title">
          <strong>${esc(benefit.name || "혜택")}</strong>
          <small>
            할인율 ${esc(benefit.rate || 0)}%
            · 한도 ${cap === null ? "미설정" : money(cap) + "원"}
            · 사용 ${money(used)}원
          </small>
        </span>
        <span class="benefit-accordion-remaining">
          잔여 ${remaining === null ? "미설정" : money(remaining) + "원"}
        </span>
      </summary>

      <div class="benefit-accordion-content">
        <div class="benefit-entry-heading">
          <strong>혜택 상세 설정</strong>
          <button type="button" class="small-button danger" data-delete-benefit="${esc(benefit.id)}" data-card-id="${esc(card.id)}">삭제</button>
        </div>

        <div class="benefit-summary">
          <span>할인율 ${esc(benefit.rate || 0)}%</span>
          <span>이번 달 한도 ${cap === null ? "미설정" : money(cap) + "원"}</span>
          <span>사용 ${money(used)}원</span>
          <span>잔여 ${remaining === null ? "미설정" : money(remaining) + "원"}</span>
        </div>

        <div class="benefit-form-grid">
          <label>이번 달 사용한 할인 금액 (원)
            <input type="number" min="0" step="1" value="${used}" data-used-input="${esc(benefit.id)}" data-card-id="${esc(card.id)}">
          </label>
          <label>할인율 (%)
            <input type="number" min="0" step="0.1" value="${esc(benefit.rate || "")}" data-rate-input="${esc(benefit.id)}" data-card-id="${esc(card.id)}">
          </label>
        </div>

        <label>혜택 이름
          <input value="${esc(benefit.name || "")}" data-benefit-name="${esc(benefit.id)}" data-card-id="${esc(card.id)}">
        </label>

        <label>세부 조건 / 메모
          <textarea rows="2" data-benefit-memo="${esc(benefit.id)}" data-card-id="${esc(card.id)}">${esc(benefit.memo || "")}</textarea>
        </label>

        <div class="tier-cap-list">
          <strong>실적 구간별 월 할인 한도</strong>
          ${card.tiers.map(tierItem => `
            <label>${esc(tierItem.name)}
              <input type="number" min="0" step="1"
                value="${esc(benefit.capsByTier?.[tierItem.id] ?? "")}"
                placeholder="한도 없음"
                data-cap-input="${esc(benefit.id)}"
                data-card-id="${esc(card.id)}"
                data-tier-id="${esc(tierItem.id)}">
            </label>
          `).join("")}
        </div>
      </div>
    </details>
  `;
}
  function cardHtml(card, index) {
    const tier = getSelectedTier(card);
    const isOpen = openCardIds.has(card.id);

    return `
      <details class="card-membership-item" data-card-details="${esc(card.id)}" ${isOpen ? "open" : ""}>
        <summary class="benefit-card-summary">
          <span>
            <strong>${esc(card.name || "카드 이름")}</strong>
            <small>${esc(card.company || "")} · ${esc(tier.name || "기본 구간")}</small>
          </span>
          <span>${card.benefits.length}개 혜택</span>
        </summary>

        <div class="card-membership-content">
          <div class="form-grid">
            <label>카드 이름
              <input value="${esc(card.name || "")}" data-card-name="${esc(card.id)}">
            </label>
            <label>카드사
              <input value="${esc(card.company || "")}" data-card-company="${esc(card.id)}">
            </label>
          </div>

          <div class="tier-add-box">
            <strong>월 실적 구간</strong>
            <label>이번 달 적용 구간
              <select data-selected-tier="${esc(card.id)}">
                ${card.tiers.map(item => `
                  <option value="${esc(item.id)}" ${item.id === card.selectedTierId ? "selected" : ""}>
                    ${esc(item.name)}
                  </option>
                `).join("")}
              </select>
            </label>
            <div class="tier-add-row">
              <input type="number" min="0" step="10000" placeholder="실적 금액 입력" data-new-tier-amount="${esc(card.id)}">
              <button type="button" data-add-tier="${esc(card.id)}">구간 추가</button>
            </div>
            <small>예: 300000 / 500000 / 700000</small>
          </div>

          <h4>카드 혜택</h4>
          ${card.benefits.map(benefit => benefitRow(benefit, card)).join("") || "<p>등록된 혜택이 없어.</p>"}

          <button type="button" data-add-benefit="${esc(card.id)}">+ 혜택 추가</button>
          <button type="button" class="danger" data-delete-card="${esc(card.id)}">카드 삭제</button>
        </div>
      </details>
    `;
  }

  function render() {
    app.innerHTML = `
      <main class="shell" data-page="cards">
        ${appHeader("money")}
        ${subNav("money", "cards")}

        <div class="page-section">
        <div class="section-heading">
          <div>
            <h2>카드 / 멤버십 관리</h2>
            <p>카드별 실적 구간과 혜택 한도를 관리해.</p>
          </div>
          <button type="button" class="soft-button" data-add-card>+ 카드 추가</button>
        </div>

        <div class="summary-grid">
          <div class="summary-card">
            <span>이번 달 할인 사용</span>
            <strong>${money(getTotalUsed(currentMonth))}원</strong>
          </div>
          <div class="summary-card">
            <span>지난달 할인 사용</span>
            <strong>${money(getTotalUsed(previousMonth))}원</strong>
          </div>
          <div class="summary-card">
            <span>월 멤버십 비용</span>
            <strong>${money(getMembershipTotal(currentMonth))}원</strong>
          </div>
        </div>

        <div class="card-list">
          ${records.cards.map(cardHtml).join("") || "<p>등록된 카드가 없어. 카드를 추가해 줘.</p>"}
        </div>

        <section class="membership-section">
          <h3>멤버십 관리</h3>
          <form id="membership-form">
            <label>멤버십 이름
              <input name="name" placeholder="예: 네이버플러스" required>
            </label>
            <label>월 이용료 (원)
              <input name="monthlyFee" type="number" min="0" required>
            </label>
            <button type="submit">멤버십 추가</button>
          </form>
          <div class="membership-list">
            ${records.memberships.map((item, index) => `
              <div class="membership-item">
                <strong>${esc(item.name)}</strong>
                <span>${money(item.monthlyFee)}원 / 월</span>
                <button type="button" data-delete-membership="${index}">삭제</button>
              </div>
            `).join("") || "<p>등록된 멤버십이 없어.</p>"}
          </div>
        </section>
        </div>
      </main>
    `;

    document.querySelectorAll("[data-card-details]").forEach(details => {
      details.addEventListener("toggle", () => {
        const id = details.dataset.cardDetails;
        if (details.open) openCardIds.add(id);
        else openCardIds.delete(id);
      });
    });

    document.querySelector("[data-add-card]")?.addEventListener("click", async () => {
      const id = newId();
      records.cards.push({
        id,
        name: "",
        company: "",
        tiers: [{ id: newId(), name: "기본 구간", amount: "" }],
        selectedTierId: null,
        benefits: []
      });
      records.cards[records.cards.length - 1].selectedTierId = records.cards[records.cards.length - 1].tiers[0].id;
      openCardIds.add(id);
      await saveAndRender("카드를 추가했어!");
    });

    document.querySelectorAll("[data-add-tier]").forEach(button => {
      button.addEventListener("click", async () => {
        const card = records.cards.find(item => item.id === button.dataset.addTier);
        const input = document.querySelector(`[data-new-tier-amount="${card.id}"]`);
        const amount = Number(input?.value || 0);
        if (!amount) {
          alert("실적 금액을 입력해 줘.");
          return;
        }
        const id = newId();
        const name = money(amount) + "원";
        card.tiers.push({ id, name, amount });
        card.benefits.forEach(benefit => {
          benefit.capsByTier = benefit.capsByTier || {};
          benefit.capsByTier[id] = "";
        });
        await saveAndRender("실적 구간을 추가했어!");
      });
    });

    document.querySelectorAll("[data-selected-tier]").forEach(select => {
      select.addEventListener("change", async () => {
        const card = records.cards.find(item => item.id === select.dataset.selectedTier);
        card.selectedTierId = select.value;
        await saveAndRender("이번 달 적용 실적 구간을 변경했어!");
      });
    });

    document.querySelectorAll("[data-add-benefit]").forEach(button => {
      button.addEventListener("click", async () => {
        const card = records.cards.find(item => item.id === button.dataset.addBenefit);
        const tier = getSelectedTier(card);
        card.benefits.push({
          id: newId(),
          name: "",
          rate: "",
          memo: "",
          capsByTier: { [tier.id]: "" },
          usedByMonth: { [currentMonth]: 0 }
        });
        openCardIds.add(card.id);
        await saveAndRender("혜택 항목을 추가했어!");
      });
    });

    document.querySelectorAll("[data-delete-benefit]").forEach(button => {
      button.addEventListener("click", async () => {
        const card = records.cards.find(item => item.id === button.dataset.cardId);
        card.benefits = card.benefits.filter(item => item.id !== button.dataset.deleteBenefit);
        await saveAndRender("혜택을 삭제했어.");
      });
    });

    document.querySelectorAll("[data-delete-card]").forEach(button => {
      button.addEventListener("click", async () => {
        if (!confirm("이 카드를 삭제할까?")) return;
        records.cards = records.cards.filter(item => item.id !== button.dataset.deleteCard);
        await saveAndRender("카드를 삭제했어.");
      });
    });

    document.querySelectorAll("[data-card-name]").forEach(input => {
      input.addEventListener("change", () => {
        const card = records.cards.find(item => item.id === input.dataset.cardName);
        card.name = input.value;
        saveAndRender();
      });
    });

    document.querySelectorAll("[data-card-company]").forEach(input => {
      input.addEventListener("change", () => {
        const card = records.cards.find(item => item.id === input.dataset.cardCompany);
        card.company = input.value;
        saveAndRender();
      });
    });

    document.querySelectorAll("[data-benefit-name]").forEach(input => {
      input.addEventListener("change", () => {
        const card = records.cards.find(item => item.id === input.dataset.cardId);
        const benefit = card.benefits.find(item => item.id === input.dataset.benefitName);
        benefit.name = input.value;
        saveAndRender();
      });
    });

    document.querySelectorAll("[data-rate-input]").forEach(input => {
      input.addEventListener("change", () => {
        const card = records.cards.find(item => item.id === input.dataset.cardId);
        const benefit = card.benefits.find(item => item.id === input.dataset.rateInput);
        benefit.rate = input.value;
        saveAndRender();
      });
    });

    document.querySelectorAll("[data-benefit-memo]").forEach(input => {
      input.addEventListener("change", () => {
        const card = records.cards.find(item => item.id === input.dataset.cardId);
        const benefit = card.benefits.find(item => item.id === input.dataset.benefitMemo);
        benefit.memo = input.value;
        saveAndRender();
      });
    });

    document.querySelectorAll("[data-cap-input]").forEach(input => {
      input.addEventListener("change", () => {
        const card = records.cards.find(item => item.id === input.dataset.cardId);
        const benefit = card.benefits.find(item => item.id === input.dataset.capInput);
        benefit.capsByTier = benefit.capsByTier || {};
        benefit.capsByTier[input.dataset.tierId] = input.value;
        saveAndRender();
      });
    });

    document.querySelectorAll("[data-used-input]").forEach(input => {
      input.addEventListener("change", () => {
        const card = records.cards.find(item => item.id === input.dataset.cardId);
        const benefit = card.benefits.find(item => item.id === input.dataset.usedInput);
        benefit.usedByMonth = benefit.usedByMonth || {};
        benefit.usedByMonth[currentMonth] = Number(input.value || 0);
        saveAndRender();
      });
    });

    document.querySelectorAll("[data-delete-membership]").forEach(button => {
      button.addEventListener("click", async () => {
        records.memberships.splice(Number(button.dataset.deleteMembership), 1);
        await saveAndRender("멤버십을 삭제했어.");
      });
    });

    document.querySelector("#membership-form")?.addEventListener("submit", async event => {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      records.memberships.push({
        name: formData.get("name"),
        monthlyFee: Number(formData.get("monthlyFee") || 0),
        active: true
      });
      await saveAndRender("멤버십을 추가했어!");
    });
  }

  render();
}



async function openHotDeals() {
  tabSubs.savings = "deals";
  const key = "hot-deals";
  const data = await loadSection(key);
  if (data === undefined) return;

  let records = data?.records || [];
  let searchText = "";

  function calculate(price, quantity, unit) {
    if (unit === "kg") return {
      value: Math.round(price / (quantity * 10)),
      label: "100g당"
    };
    if (unit === "g") return {
      value: Math.round(price / quantity * 100),
      label: "100g당"
    };
    if (unit === "L") return {
      value: Math.round(price / (quantity * 10)),
      label: "100ml당"
    };
    if (unit === "ml") return {
      value: Math.round(price / quantity * 100),
      label: "100ml당"
    };

    return {
      value: Math.round(price / quantity),
      label: `1${unit}당`
    };
  }

  function render() {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    app.innerHTML = `
      <main class="shell" data-page="deals">
        ${appHeader("savings")}
        <button class="back-button" id="hot-deals-back">← 홈으로</button>
        ${subNav("savings", "deals")}

        <section class="card">
          <div class="eyebrow">OUR FAMILY HOT DEALS</div>
          <h2>🔥 핫딜기록</h2>
          <p>우리 가족 알뜰 쇼핑 기록</p>

          <form id="hot-deal-form">
            <label>쇼핑몰
              <input id="deal-shop" placeholder="예: G마켓, 쿠팡, 네이버" required>
            </label>

            <label>상품명
              <input id="deal-name" placeholder="예: 고춧가루" required>
            </label>

            <label>구매 가격 (원)
              <input id="deal-price" type="number" min="0" step="1" placeholder="15000" required>
            </label>

            <label>총 수량
              <input id="deal-quantity" type="number" min="0.01" step="any" placeholder="예: 1" required>
            </label>

            <label>단위
              <select id="deal-unit">
                <option value="g">g</option>
                <option value="kg">kg</option>
                <option value="ml">ml</option>
                <option value="L">L</option>
                <option value="개">개</option>
                <option value="팩">팩</option>
                <option value="봉">봉</option>
                <option value="롤">롤</option>
                <option value="세트">세트</option>
              </select>
            </label>

            <p style="font-size:12px; color:#8b7a6b;">
              묶음 상품은 전체 용량이나 전체 개수를 입력해 줘.
              예: 2L 생수 6병은 12L
            </p>

            <label>구매일
              <input id="deal-date" type="date" value="${today}" required>
            </label>

            <label>메모
              <textarea id="deal-memo" rows="2" placeholder="쿠폰, 할인 정보 등을 기록해 줘."></textarea>
            </label>

            <div id="deal-unit-preview" style="padding:14px; background:#f7f2e6; border-radius:12px; margin:14px 0;">
              가격을 입력하면 단위당 가격이 계산돼.
            </div>

            <button type="submit" class="primary-button">+ 핫딜 기록 저장하기</button>
          </form>
        </section>

        <section class="card">
        <div style="margin:14px 0;">
  <input
    id="deal-search"
    type="search"
    placeholder="🔍 상품명 검색 (예: 고춧가루)"
    value="${esc(searchText)}"
  >
</div>
          <h2>🛍️ 구매 기록</h2>
          <p>총 ${records.length}개</p>

         ${records
  .map((item, index) => ({ item, index }))
  .filter(({ item }) =>
    `${item.name} ${item.shop}`.toLowerCase().includes(searchText.toLowerCase())
  )
  .map(({ item, index }) => `
            <div class="growth-record" style="margin-bottom:12px;">
              <strong>${esc(item.shop)} · ${esc(item.name)}</strong>
              <p>구매 가격: ${Number(item.price).toLocaleString("ko-KR")}원</p>
              <p>총 수량: ${Number(item.quantity).toLocaleString("ko-KR")}${esc(item.unit)}</p>
              <p>구매일: ${esc(item.date)}</p>
              <p style="color:#8a5a2b; font-weight:bold;">
                ${esc(item.unitLabel)} ${Number(item.unitPrice).toLocaleString("ko-KR")}원
              </p>
              ${item.memo ? `<p>메모: ${esc(item.memo)}</p>` : ""}
              <button type="button" class="soft-button" data-delete-deal="${index}">삭제</button>
            </div>
          `).join("") || "<p>아직 등록된 구매 기록이 없어. 첫 기록을 남겨봐! 😊</p>"}
        </section>
      </main>
    `;

    document.querySelector("#hot-deals-back").onclick = renderHome;
    document.querySelector("#deal-search").addEventListener("input", event => {
  searchText = event.target.value;
  render();
  const searchInput = document.querySelector("#deal-search");
  searchInput.focus();
  searchInput.setSelectionRange(searchText.length, searchText.length);
});

    const priceInput = document.querySelector("#deal-price");
    const quantityInput = document.querySelector("#deal-quantity");
    const unitInput = document.querySelector("#deal-unit");
    const preview = document.querySelector("#deal-unit-preview");

    function updatePreview() {
      const price = Number(priceInput.value);
      const quantity = Number(quantityInput.value);
      const unit = unitInput.value;

      if (priceInput.value === "" || quantityInput.value === "" || quantity <= 0 || price < 0) {
        preview.textContent = "가격과 수량을 입력하면 자동 계산돼.";
        return;
      }

      const result = calculate(price, quantity, unit);
      preview.textContent = `${result.label} ${result.value.toLocaleString("ko-KR")}원`;
    }

    priceInput.addEventListener("input", updatePreview);
    quantityInput.addEventListener("input", updatePreview);
    unitInput.addEventListener("change", updatePreview);

    document.querySelector("#hot-deal-form").onsubmit = async event => {
      event.preventDefault();

      const shop = document.querySelector("#deal-shop").value.trim();
      const name = document.querySelector("#deal-name").value.trim();
      const price = Number(priceInput.value);
      const quantity = Number(quantityInput.value);
      const unit = unitInput.value;
      const date = document.querySelector("#deal-date").value;
      const memo = document.querySelector("#deal-memo").value.trim();

      if (!shop || !name || !date || price < 0 || quantity <= 0 ||
          priceInput.value === "" || quantityInput.value === "") {
        return showMessage("상품 정보와 가격, 수량을 확인해 줘.");
      }

      const result = calculate(price, quantity, unit);

      records.unshift({
        shop,
        name,
        price,
        quantity,
        unit,
        date,
        unitPrice: result.value,
        unitLabel: result.label,
        memo
      });

      if (await saveSection(key, { records })) {
        showMessage("핫딜 기록을 저장했어! ❤️");
        render();
      }
    };

    document.querySelectorAll("[data-delete-deal]").forEach(button => {
      button.onclick = async () => {
        records.splice(Number(button.dataset.deleteDeal), 1);
        if (await saveSection(key, { records })) {
          showMessage("구매 기록을 삭제했어.");
          render();
        }
      };
    });
  }

  render();
}

// 정가네 휴대폰 뒤로가기 처리
window.addEventListener("popstate", () => {
  const isHome = Boolean(document.querySelector('[data-page="home"]'));

  if (!isHome) {
    renderHome();
  }
});

// 개발 빌드에서만 쓰는 화면 미리보기용 손잡이 (배포 빌드에는 포함되지 않아요)
if (import.meta.env.DEV) {
  window.__famPreview = {
    renderHome,
    renderLogin,
    openSection,
    openSectionByName: openSection,
    openTab,
    setSession(user = { id: "preview-user" }, familyId = "preview-family") {
      currentUser = user;
      currentFamilyId = familyId;
    }
  };
}

start();
