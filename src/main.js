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

// 상단 빠른 이동 탭 (key는 화면 구분용, title이 null이면 홈)
const navItems = [
  { key: "home", icon: "🏠", label: "홈", title: null, sub: "우리집 다섯식구" },
  { key: "meal", icon: "🍚", label: "식단", title: "식단 & 급식표", sub: "이번 달 식단과 급식표" },
  { key: "shopping", icon: "🛒", label: "장보기", title: "장보기 / 냉장고 재료", sub: "장보기 · 냉장고 · 마트 행사" },
  { key: "coupons", icon: "🎫", label: "쿠폰", title: "쿠폰 목록", sub: "내가 가진 할인쿠폰" },
  { key: "deals", icon: "🔥", label: "핫딜", title: "핫딜정리", sub: "알뜰 쇼핑 기록" },
  { key: "cards", icon: "💳", label: "카드", title: "카드/멤버십", sub: "카드 혜택 · 멤버십" },
  { key: "budget", icon: "💰", label: "가계부", title: "가계부", sub: "수입과 지출" },
  { key: "house", icon: "🏡", label: "집안", title: "집안 관리", sub: "우리 집 할 일" }
];

function navItem(key) {
  return navItems.find(item => item.key === key) || null;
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
            data-nav="${esc(item.title || "")}"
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
  const tab = event.target.closest("[data-nav]");

  if (tab) {
    const title = tab.dataset.nav;
    if (!title) renderHome();
    else openSection(title);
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
}

async function openSection(title) {
  history.pushState({ jeongFamilyPage: "menu" }, "", location.href);
  if (title === "식단 & 급식표") return openMealPlan();
  if (title === "쿠폰 목록") return openCoupons();
  if (title === "장보기 / 냉장고 재료") return openShoppingFridge();
  if (title === "집안 관리") return openHouseholdManagement();
  if (title === "핫딜정리") return openHotDeals();
  if (title === "카드/멤버십") return openCardsMembership();
  if (title === "가계부") return openBudget();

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


async function openMealPlan() {
  const settings = await loadFamilySettings();
  if (!settings) return;

  if (!settings.institutions.length) {
    showMessage("먼저 '아이들 / 기관 설정'에서 기관을 추가해줘.");
    return openChildrenSettings();
  }

  const month = monthKey();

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
        <h2>우리집 급식표</h2>
        <p>${month} · 모든 기관의 급식표를 한눈에 확인해봐 ❤️</p>

        ${mealData.map(({ institution, saved }) => `
          <div class="meal-institution-card"
  data-institution-id="${esc(institution.id)}">

            <h3>${esc(institution.name)}</h3>
            <p style="color:#8b7a6b; font-size:13px;">${esc(institution.type)}</p>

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

            <button type="button" data-open-calendar class="soft-button">
              📅 날짜별 식단 달력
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

  document.querySelectorAll(".meal-institution-card").forEach(card => {
    const institutionId = card.dataset.institutionId;
    const item = mealData.find(data => data.institution.id === institutionId);

    card.querySelector("[data-open-calendar]").addEventListener("click", () => {
      openMealCalendar(institutionId);
    });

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



async function openMealCalendar(institutionId) {
  const today = new Date();
  let viewDate = new Date(today.getFullYear(), today.getMonth(), 1);
  let selectedDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  let records = {};

  async function loadMonth() {
    const key = `meal-calendar-${institutionId}-${viewDate.getFullYear()}-${String(viewDate.getMonth() + 1).padStart(2, "0")}`;
    const data = await loadSection(key);
    if (data === undefined) return false;
    records = data?.records || {};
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
      const dateKey = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const hasMeal = records[dateKey] &&
        (records[dateKey].breakfast || records[dateKey].lunch || records[dateKey].dinner);
      const selected = dateKey === selectedDate;

      days += `
        <button type="button" class="meal-day${selected ? " on" : ""}" data-meal-day="${dateKey}">
          <strong>${day}</strong>
          <span class="meal-day-mark">${hasMeal ? "●" : ""}</span>
        </button>`;
    }

    const meal = records[selectedDate] || {};

    app.innerHTML = `
      <main class="shell">
        ${appHeader("meal")}
        <button class="back-button" id="calendar-back">← 급식표로</button>
        <section class="card">
          <div class="eyebrow">OUR MEAL CALENDAR</div>
          <h2>날짜별 식단 달력</h2>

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
            <h3>${selectedDate} 식단 입력</h3>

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

    document.querySelector("#calendar-back").onclick = () => openMealPlan(institutionId);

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

      const key = `meal-calendar-${institutionId}-${year}-${String(month + 1).padStart(2, "0")}`;
      const ok = await saveSection(key, { records });

      if (ok) {
        showMessage("날짜별 식단을 저장했어! ❤️");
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
        ${appHeader("coupons")}
        <button class="back-button" id="couponBack">← 홈으로</button>

        <header class="page-header">
          <div class="eyebrow">MY COUPONS</div>
          <h1>🎫 쿠폰 목록</h1>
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
async function openShoppingFridge() {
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
    alert("데이터를 불러오지 못했어요: " + error.message);
    return;
  }

  let items = data?.value || { shopping: [], fridge: [] };
  let activeTab = "shopping";
  items.events = items.events || [];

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

  function render() {
    app.innerHTML = `
      <main class="shell">
        ${appHeader("shopping")}
        <button class="back-button" id="shoppingBack">← 홈으로</button>

        <header class="page-header">
          <div class="eyebrow">OUR FAMILY KITCHEN</div>
          <h1>🛒 장보기 & 냉장고</h1>
          <div class="tab-menu">
            <button type="button" class="soft-button" id="shoppingTab">🛒 장보기</button>
            <button type="button" class="soft-button" id="fridgeTab">🧊 냉장고</button>
            <button type="button" class="soft-button" id="eventTab">🏷️ 마트 행사</button>
          </div>
          <p>우리 가족의 식재료를 한곳에서 관리해요.</p>
        </header>

        <section class="card" id="shoppingSection">
          <h2>🛒 장보기 목록</h2>
          <form id="shoppingForm">
            <input id="shoppingName" placeholder="살 물건을 입력해 줘" required />
            <button class="primary" type="submit">+ 장보기 추가</button>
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
               <button class="ghost" data-delete-shopping="${index}">삭제</button>
              </div>
            `).join("") || "<p>아직 장보기 목록이 없어요.</p>"}
          </div>
        </section>

        <section class="card" id="fridgeSection">
          <h2>🧊 냉장고 식재료</h2>
          <form id="fridgeForm">
            <input id="fridgeName" placeholder="식재료 이름" required />
            <button class="primary" type="submit">+ 식재료 등록</button>
          </form>

          <div id="fridgeList">
            ${items.fridge.map((item, index) => `
              <div class="growth-record">
                <strong>${escapeText(item.name)}</strong>
                <button class="ghost" data-delete-fridge="${index}">삭제</button>
              </div>
            `).join("") || "<p>등록된 식재료가 없어요.</p>"}
          </div>
        </section>
        <section class="card" id="eventSection">
  <h2>🏷️ 이번 주 마트 행사</h2>
  <p>놓치고 싶지 않은 할인 상품과 쿠폰을 기록해 둬.</p>

  <form id="eventForm">
    <label>마트 이름
      <input id="eventShop" placeholder="예: 이마트, 홈플러스" required>
    </label>

    <label>행사 상품
      <input id="eventName" placeholder="예: 계란 30구" required>
    </label>

    <label>할인 가격 (원)
      <input id="eventPrice" type="number" min="0" placeholder="예: 5980" required>
    </label>

    <label>행사 기간
      <input id="eventDate" placeholder="예: 11/12~11/18">
    </label>

    <label>쿠폰 및 메모
      <textarea id="eventMemo" rows="2" placeholder="쿠폰 사용 조건이나 할인 정보"></textarea>
    </label>

    <button class="primary" type="submit">+ 행사 기록 저장</button>
  </form>

  <div id="eventList"></div>
</section>
      </main>
    `;

    document.querySelector("#shoppingBack").onclick = renderHome;
    document.querySelector("#eventList").innerHTML =
  items.events.map((item, index) => `
    <div class="event-record">
      <strong>${escapeText(item.shop)} · ${escapeText(item.name)}</strong>
      <p>할인 가격: ${Number(item.price).toLocaleString("ko-KR")}원</p>
      ${item.date ? `<p>행사 기간: ${escapeText(item.date)}</p>` : ""}
      ${item.memo ? `<p>메모: ${escapeText(item.memo)}</p>` : ""}
     <button class="ghost" data-delete-event="${index}">삭제</button>
    </div>
  `).join("") || "<p>아직 등록된 행사가 없어.</p>";

// 탭 전환
const shoppingSection = document.querySelector("#shoppingSection");
const fridgeSection = document.querySelector("#fridgeSection");
const eventSection = document.querySelector("#eventSection");

function showTab(section) {
  shoppingSection.style.display = section === "shopping" ? "" : "none";
  fridgeSection.style.display = section === "fridge" ? "" : "none";
  eventSection.style.display = section === "event" ? "" : "none";

  ["shopping", "fridge", "event"].forEach(name => {
    const button = document.querySelector(`#${name}Tab`);
    if (button) button.classList.toggle("on", name === section);
  });
}

document.querySelector("#shoppingTab").onclick = () => {
  activeTab = "shopping";
  showTab("shopping");
};

document.querySelector("#fridgeTab").onclick = () => {
  activeTab = "fridge";
  showTab("fridge");
};

document.querySelector("#eventTab").onclick = () => {
  activeTab = "event";
  showTab("event");
};
    
    // 마트 행사 저장
document.querySelector("#eventForm").onsubmit = async event => {
  event.preventDefault();

  const shop = document.querySelector("#eventShop").value.trim();
  const name = document.querySelector("#eventName").value.trim();
  const price = Number(document.querySelector("#eventPrice").value);
  const date = document.querySelector("#eventDate").value.trim();
  const memo = document.querySelector("#eventMemo").value.trim();

  if (!shop || !name || document.querySelector("#eventPrice").value === "") {
    return alert("마트 이름, 상품명, 가격을 입력해 줘.");
  }

  items.events.unshift({ shop, name, price, date, memo });

  if (await saveItems()) {
  alert("마트 행사 기록을 저장했어! ❤️");
  activeTab = "event";
  render();
}
};

// 마트 행사 삭제
document.querySelectorAll("[data-delete-event]").forEach(button => {
  button.onclick = async () => {
    items.events.splice(Number(button.dataset.deleteEvent), 1);

    if (await saveItems()) {
      render();
    }
  };
});
document.querySelector("#fridgeTab").onclick = () => showTab("fridge");
document.querySelector("#eventTab").onclick = () => showTab("event");

showTab(activeTab);

    document.querySelector("#shoppingForm").onsubmit = async event => {
      event.preventDefault();
      const name = document.querySelector("#shoppingName").value.trim();
      if (!name) return;

      items.shopping.push({ name, done: false });
      if (await saveItems()) render();
    };

    document.querySelector("#fridgeForm").onsubmit = async event => {
      event.preventDefault();
      const name = document.querySelector("#fridgeName").value.trim();
      if (!name) return;

      items.fridge.push({ name });
      if (await saveItems()) render();
    };

    document.querySelectorAll("[data-check-shopping]").forEach(button => {
      button.onchange = async () => {
        const index = Number(button.dataset.checkShopping);
        items.shopping[index].done = button.checked;
        if (await saveItems()) render();
      };
    });

    document.querySelectorAll("[data-delete-shopping]").forEach(button => {
      button.onclick = async () => {
        items.shopping.splice(Number(button.dataset.deleteShopping), 1);
        if (await saveItems()) render();
      };
    });

    document.querySelectorAll("[data-delete-fridge]").forEach(button => {
      button.onclick = async () => {
        items.fridge.splice(Number(button.dataset.deleteFridge), 1);
        if (await saveItems()) render();
      };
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
      <main class="shell">
        ${appHeader("house")}
        <button class="back-button" id="houseBack">← 홈으로</button>

        <header class="page-header">
          <div class="eyebrow">OUR FAMILY HOME</div>
          <h1>🏡 우리집 집안 관리</h1>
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



async function openBudget() {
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

  const { data: transactions, error: transactionError } = await supabase
    .from("budget_transactions")
    .select("*")
    .eq("family_id", currentFamilyId)
    .order("transaction_date", { ascending: false });

  if (transactionError) {
    alert("수입·지출 내역을 불러오지 못했어요: " + transactionError.message);
    return;
  }

  const initialBalance = Number(settings?.initial_balance ?? 20144000);

  const income = (transactions || [])
    .filter(item => item.type === "income" && item.is_received)
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const expense = (transactions || [])
    .filter(item => item.type === "expense")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const balance = initialBalance + income - expense;

  const today = new Date();
  const todayString = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")
  ].join("-");

  const pendingIncome = (transactions || []).filter(
    item => item.type === "income" && !item.is_received
  );

  const receivedIncome = (transactions || []).filter(
    item => item.type === "income" && item.is_received
  );
    const selectedYear = Number(settings?.budget_year ?? 2027);
  const monthlyBudget = Number(settings?.monthly_budget ?? 2132000);

  const monthlyExpenses = Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    const monthString = String(month).padStart(2, "0");

    const startDate = `${selectedYear}-${monthString}-01`;
    const endDate = month === 12
      ? `${selectedYear + 1}-01-01`
      : `${selectedYear}-${String(month + 1).padStart(2, "0")}-01`;

    const spent = (transactions || [])
      .filter(item =>
        item.type === "expense" &&
        item.transaction_date >= startDate &&
        item.transaction_date < endDate
      )
      .reduce((sum, item) => sum + Number(item.amount), 0);

    return {
      month,
      spent,
      remaining: monthlyBudget - spent
    };
  });

    const annualIncomes = (transactions || []).filter(item =>
    item.type === "income" &&
    item.is_received &&
    item.transaction_date >= `${selectedYear}-01-01` &&
    item.transaction_date < `${selectedYear + 1}-01-01`
  );

  const annualIncomeTotal = annualIncomes.reduce(
    (sum, item) => sum + Number(item.amount),
    0
  );

  const incomeByCategory = {
    "기프티콘 판매": 0,
    "앱테크": 0,
    "공모주": 0,
    "기타 수입": 0
  };

  annualIncomes.forEach(item => {
    if (incomeByCategory[item.category] !== undefined) {
      incomeByCategory[item.category] += Number(item.amount);
    }
  });
  const annualExpenses = (transactions || []).filter(item =>
    item.type === "expense" &&
    item.transaction_date >= `${selectedYear}-01-01` &&
    item.transaction_date < `${selectedYear + 1}-01-01`
  );

  const annualExpenseTotal = annualExpenses.reduce(
    (sum, item) => sum + Number(item.amount),
    0
  );

  const expenseByCategory = {};

  annualExpenses.forEach(item => {
    expenseByCategory[item.category] =
      (expenseByCategory[item.category] || 0) + Number(item.amount);
  });

  const annualExpenseList = Object.entries(expenseByCategory)
    .sort((a, b) => b[1] - a[1]);
    const monthlyIncomes = Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    const monthString = String(month).padStart(2, "0");

    const startDate = `${selectedYear}-${monthString}-01`;
    const endDate = month === 12
      ? `${selectedYear + 1}-01-01`
      : `${selectedYear}-${String(month + 1).padStart(2, "0")}-01`;

    const income = annualIncomes
      .filter(item =>
        item.transaction_date >= startDate &&
        item.transaction_date < endDate
      )
      .reduce((sum, item) => sum + Number(item.amount), 0);

    return { month, income };
  });

  const maxMonthlyIncome = Math.max(
    1,
    ...monthlyIncomes.map(item => item.income)
  );
  const monthlyExpensesForChart = Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    const monthString = String(month).padStart(2, "0");

    const startDate = `${selectedYear}-${monthString}-01`;
    const endDate = month === 12
      ? `${selectedYear + 1}-01-01`
      : `${selectedYear}-${String(month + 1).padStart(2, "0")}-01`;

    const expense = annualExpenses
      .filter(item =>
        item.transaction_date >= startDate &&
        item.transaction_date < endDate
      )
      .reduce((sum, item) => sum + Number(item.amount), 0);

    return { month, expense };
  });

  const maxMonthlyExpense = Math.max(
    1,
    ...monthlyExpensesForChart.map(item => item.expense)
  );
  app.innerHTML = `
    <main class="shell">
      ${appHeader("budget")}
      <button class="back-button" id="budgetBack">← 홈으로</button>

      <header class="page-header">
        <div class="eyebrow">JEONG FAMILY BUDGET</div>
        <h1>💰 정가네 가계부</h1>
        <p>2027년 우리 가족의 한 해 살림</p>
      </header>

      <section class="card">
        <h2>우리 가족 현재 잔액</h2>
        <h1>${balance.toLocaleString("ko-KR")}원</h1>
        <p>초기 생활비 ${initialBalance.toLocaleString("ko-KR")}원</p>
        <p>실제 수입 +${income.toLocaleString("ko-KR")}원</p>
        <p>실제 지출 -${expense.toLocaleString("ko-KR")}원</p>
      </section>

      <section class="card">
        <h2>📅 2027년 예산</h2>
        <p>월 기본 예산 2,132,000원</p>
        <p>연간 계획 예산 25,744,000원</p>
        <p>비상금 월 적립 200,000원</p>
      </section>

      <section class="card">
        <h2>💰 ${selectedYear}년 연간 부수입</h2>

        <div style="
          background:#fdf4e8;
          border-radius:14px;
          padding:18px;
          margin-top:14px;
        ">
          <p style="color:#8b7a6b; font-size:13px; margin:0;">
            실제 입금된 부수입 총액
          </p>
          <h1 style="color:#6e4520; margin:8px 0 0;">
            ${annualIncomeTotal.toLocaleString("ko-KR")}원
          </h1>
        </div>

        <h3 style="margin-top:22px;">수입 종류별 합계</h3>

        ${Object.entries(incomeByCategory).map(([category, amount]) => `
          <div style="
            display:flex;
            justify-content:space-between;
            padding:12px 0;
            border-bottom:1px solid #efe3d6;
          ">
            <span>${esc(category)}</span>
            <strong>${amount.toLocaleString("ko-KR")}원</strong>
          </div>
        `).join("")}
      </section>
      <section class="card">
        <h2>💸 ${selectedYear}년 연간 지출</h2>

        <div style="
          background:#fdf4e8;
          border-radius:14px;
          padding:18px;
          margin-top:14px;
        ">
          <p style="color:#8b7a6b; font-size:13px; margin:0;">
            실제 지출 총액
          </p>
          <h1 style="color:#6e4520; margin:8px 0 0;">
            ${annualExpenseTotal.toLocaleString("ko-KR")}원
          </h1>
        </div>

        <h3 style="margin-top:22px;">지출 항목별 합계</h3>

        ${annualExpenseList.length > 0
          ? annualExpenseList.map(([category, amount]) => `
            <div style="
              display:flex;
              justify-content:space-between;
              padding:12px 0;
              border-bottom:1px solid #efe3d6;
            ">
              <span>${esc(category)}</span>
              <strong>${amount.toLocaleString("ko-KR")}원</strong>
            </div>
          `).join("")
          : '<p style="color:#a8988a;">아직 등록된 지출이 없어.</p>'
        }
      </section>
            <section class="card">
        <h2>📉 월별 지출 그래프</h2>
        <p style="color:#8b7a6b; font-size:13px;">
          매월 실제로 지출한 금액이야.
        </p>

        <div style="
          display:flex;
          align-items:flex-end;
          gap:8px;
          height:190px;
          margin-top:24px;
          padding:10px 0;
          border-bottom:1px solid #efe3d6;
        ">
          ${monthlyExpensesForChart.map(item => `
            <div style="
              flex:1;
              display:flex;
              flex-direction:column;
              align-items:center;
              justify-content:flex-end;
              height:100%;
              min-width:0;
            ">
              <span style="
                font-size:10px;
                color:#8b7a6b;
                margin-bottom:5px;
                white-space:nowrap;
              ">
                ${item.expense > 0
                  ? item.expense.toLocaleString("ko-KR")
                  : ""}
              </span>

              <div style="
                width:100%;
                max-width:28px;
                height:${item.expense > 0
                  ? Math.max(5, item.expense / maxMonthlyExpense * 125)
                  : 2}px;
                background:#e2a48b;
                border-radius:6px 6px 0 0;
              "></div>

              <span style="font-size:11px; color:#7d6b5b; margin-top:8px;">
                ${item.month}월
              </span>
            </div>
          `).join("")}
        </div>
      </section>
      <section class="card">
        <h2>📈 월별 부수입 그래프</h2>
        <p style="color:#8b7a6b; font-size:13px;">
          매월 실제로 입금된 부수입이야.
        </p>

        <div style="
          display:flex;
          align-items:flex-end;
          gap:8px;
          height:190px;
          margin-top:24px;
          padding:10px 0;
          border-bottom:1px solid #efe3d6;
        ">
          ${monthlyIncomes.map(item => `
            <div style="
              flex:1;
              display:flex;
              flex-direction:column;
              align-items:center;
              justify-content:flex-end;
              height:100%;
              min-width:0;
            ">
              <span style="
                font-size:10px;
                color:#8b7a6b;
                margin-bottom:5px;
                white-space:nowrap;
              ">
                ${item.income > 0 ? item.income.toLocaleString("ko-KR") : ""}
              </span>

              <div style="
                width:100%;
                max-width:28px;
                height:${item.income > 0 ? Math.max(5, item.income / maxMonthlyIncome * 125) : 2}px;
                background:#d7a445;
                border-radius:6px 6px 0 0;
              "></div>

              <span style="font-size:11px; color:#7d6b5b; margin-top:8px;">
                ${item.month}월
              </span>
            </div>
          `).join("")}
        </div>
      </section>

      <section class="card">
        <h2>📅 ${selectedYear}년 월별 가계부</h2>
        <p style="color:#8b7a6b; font-size:13px;">
          확인하고 싶은 달을 선택해 줘.
        </p>

        <div style="
          display:grid;
          grid-template-columns:repeat(3, 1fr);
          gap:10px;
          margin-top:16px;
        ">
          ${monthlyExpenses.map(item => `
            <button
              type="button"
              data-budget-month="${item.month}"
              style="
                padding:14px 8px;
                border:1px solid #efe3d6;
                border-radius:13px;
                background:#fffaf3;
                color:#6e4520;
                text-align:center;
              "
            >
              <strong>${item.month}월</strong>
              <div style="font-size:12px; margin-top:7px;">
                지출 ${item.spent.toLocaleString("ko-KR")}원
              </div>
              <div style="font-size:11px; color:#8b7a6b; margin-top:4px;">
                잔액 ${item.remaining.toLocaleString("ko-KR")}원
              </div>
            </button>
          `).join("")}
        </div>
      </section>

      <section class="card">
        <h2>💵 수당 등록</h2>
        <p>아동수당, 부모급여, 출산지원금 등 실제 받을 수당을 등록해 줘.</p>

        <form id="incomeForm">
          <label>수당 이름</label>
          <input
            id="incomeTitle"
            type="text"
            placeholder="예: 아동수당"
            required
            style="width:100%; box-sizing:border-box; margin:8px 0 16px; padding:12px; border:1px solid #e6d8c8; border-radius:10px;"
          >

          <label>예정 금액</label>
          <input
            id="incomeAmount"
            type="number"
            min="1"
            placeholder="예: 300000"
            required
            style="width:100%; box-sizing:border-box; margin:8px 0 16px; padding:12px; border:1px solid #e6d8c8; border-radius:10px;"
          >

          <label>입금 예정일</label>
          <input
            id="incomeExpectedDate"
            type="date"
            value="${todayString}"
            required
            style="width:100%; box-sizing:border-box; margin:8px 0 16px; padding:12px; border:1px solid #e6d8c8; border-radius:10px;"
          >

          <label>메모 (선택)</label>
          <input
            id="incomeMemo"
            type="text"
            placeholder="예: 매월 지급"
            style="width:100%; box-sizing:border-box; margin:8px 0 16px; padding:12px; border:1px solid #e6d8c8; border-radius:10px;"
          >

          <button
            type="submit"
            style="width:100%; padding:14px; border:0; border-radius:12px; background:#8a5a2b; color:white; font-size:15px;"
          >
            수당 등록하기
          </button>
        </form>
      </section>

      <section class="card">
        <h2>⏳ 입금 대기 중인 수당</h2>
        ${
          pendingIncome.length
            ? pendingIncome.map(item => `
              <div style="padding:14px 0; border-bottom:1px solid #efe3d6;">
                <strong>${esc(item.title)}</strong>
                <p>${Number(item.amount).toLocaleString("ko-KR")}원</p>
                <p style="color:#8b7a6b; font-size:13px;">
                  입금 예정일: ${esc(item.expected_date || item.transaction_date)}
                </p>
                ${item.memo ? `<p style="color:#8b7a6b;">${esc(item.memo)}</p>` : ""}
                <button
                  type="button"
                  data-receive-income="${esc(item.id)}"
                  style="padding:9px 14px; border:0; border-radius:9px; background:#efe3d6; color:#6e4520;"
                >
                  입금 완료
                </button>
              </div>
            `).join("")
            : `<p style="color:#a8988a;">등록된 입금 예정 수당이 없어.</p>`
        }
      </section>

      <section class="card">
        <h2>✅ 입금 완료된 수당</h2>
        ${
          receivedIncome.length
            ? receivedIncome.map(item => `
              <div style="padding:12px 0; border-bottom:1px solid #efe3d6;">
                <strong>${esc(item.title)}</strong>
                <p>+${Number(item.amount).toLocaleString("ko-KR")}원</p>
                <p style="color:#8b7a6b; font-size:13px;">
                  실제 입금일: ${esc(item.received_date || item.transaction_date)}
                </p>
              </div>
            `).join("")
            : `<p style="color:#a8988a;">아직 입금 완료된 수당이 없어.</p>`
        }
      </section>
    </main>
  `;

  document.querySelector("#budgetBack").onclick = renderHome;
    document.querySelectorAll("[data-budget-month]").forEach(button => {
    button.onclick = () => {
      const month = Number(button.dataset.budgetMonth);
      openBudgetMonth(month);
    };
  });

  document.querySelector("#incomeForm").onsubmit = async (event) => {
    event.preventDefault();

    const title = document.querySelector("#incomeTitle").value.trim();
    const amount = Number(document.querySelector("#incomeAmount").value);
    const expectedDate = document.querySelector("#incomeExpectedDate").value;
    const memo = document.querySelector("#incomeMemo").value.trim();

    if (!title || amount <= 0 || !expectedDate) {
      alert("수당 이름, 금액, 입금 예정일을 확인해 줘.");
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
    openBudget();
  };

  document.querySelectorAll("[data-receive-income]").forEach(button => {
    button.onclick = async () => {
      const incomeId = button.dataset.receiveIncome;

      if (!confirm("이 수당이 실제로 입금됐어?")) return;

      const { error } = await supabase
        .from("budget_transactions")
        .update({
          is_received: true,
          received_date: todayString,
          transaction_date: todayString
        })
        .eq("id", incomeId)
        .eq("family_id", currentFamilyId);

      if (error) {
        alert("입금 완료 처리에 실패했어요: " + error.message);
        return;
      }

      alert("입금 완료! 현재 잔액에 반영했어.");
      openBudget();
    };
  });
}




async function openBudgetMonth(month) {
  if (!currentFamilyId) {
    alert("가족 공간을 확인할 수 없어요.");
    return;
  }

  const { data: settings, error: settingsError } = await supabase
    .from("budget_settings")
    .select("*")
    .eq("family_id", currentFamilyId)
    .maybeSingle();

  if (settingsError) {
    alert("예산을 불러오지 못했어요: " + settingsError.message);
    return;
  }

  const year = Number(settings?.budget_year ?? 2027);
  const monthlyBudget = Number(settings?.monthly_budget ?? 2132000);

  const monthString = String(month).padStart(2, "0");
  const startDate = `${year}-${monthString}-01`;

  const endDate = month === 12
    ? `${year + 1}-01-01`
    : `${year}-${String(month + 1).padStart(2, "0")}-01`;

  const { data: expenses, error } = await supabase
    .from("budget_transactions")
    .select("*")
    .eq("family_id", currentFamilyId)
    .eq("type", "expense")
    .gte("transaction_date", startDate)
    .lt("transaction_date", endDate)
    .order("transaction_date", { ascending: false });

  if (error) {
    alert("월별 지출을 불러오지 못했어요: " + error.message);
    return;
  }

  const { data: incomes, error: incomeError } = await supabase
    .from("budget_transactions")
    .select("*")
    .eq("family_id", currentFamilyId)
    .eq("type", "income")
    .eq("is_received", true)
    .gte("transaction_date", startDate)
    .lt("transaction_date", endDate)
    .order("transaction_date", { ascending: false });

   if (incomeError) {
    alert("월별 수입을 불러오지 못했어요: " + incomeError.message);
    return;
  }

  const totalExpense = (expenses || []).reduce(
    (sum, item) => sum + Number(item.amount),
    0
  );

  const totalIncome = (incomes || []).reduce(
    (sum, item) => sum + Number(item.amount),
    0
  );

  const remaining = monthlyBudget - totalExpense;
  const categoryExpenses = {};

  (expenses || []).forEach(item => {
    categoryExpenses[item.category] =
      (categoryExpenses[item.category] || 0) + Number(item.amount);
  });

  const categoryExpenseList = Object.entries(categoryExpenses)
    .sort((a, b) => b[1] - a[1]);

  app.innerHTML = `
    <main class="shell">
      ${appHeader("budget")}
      <button class="back-button" id="monthBack">← 가계부로</button>

      <header class="page-header">
        <div class="eyebrow">JEONG FAMILY BUDGET</div>
        <h1>📅 ${year}년 ${month}월</h1>
        <p>우리 가족의 월별 살림 기록</p>
      </header>

            <section class="card">
        <h2>이번 달 예산</h2>
        <h1>${monthlyBudget.toLocaleString("ko-KR")}원</h1>
        <p>월 기본 예산</p>
      </section>

      <section class="card">
        <h2>💰 이번 달 실제 수입</h2>
        <h1 style="color:#4f8a62;">
          +${totalIncome.toLocaleString("ko-KR")}원
        </h1>
        <p style="color:#8b7a6b; font-size:13px;">
          실제 입금된 수입 합계
        </p>
      </section>

      <section class="card">
        <h2>💸 이번 달 실제 지출</h2>
        <h1>${totalExpense.toLocaleString("ko-KR")}원</h1>
        <p>남은 예산</p>
        <h2 style="color:${remaining < 0 ? "#c0543f" : "#6e4520"};">
          ${remaining.toLocaleString("ko-KR")}원
        </h2>
        ${
          remaining < 0
            ? `<p style="color:#c0543f;">이번 달 예산을 초과했어.</p>`
            : ""
        }
      </section>

      <section class="card">
        <h2>➕ 지출 입력</h2>
        <p style="color:#8b7a6b; font-size:13px;">
          이 달에 실제로 결제한 지출을 기록해 줘.
        </p>

        <form id="expenseForm">
          <label>지출 항목</label>
          <select
            id="expenseCategory"
            required
            style="width:100%; box-sizing:border-box; margin:8px 0 16px; padding:12px; border:1px solid #e6d8c8; border-radius:10px; background:white;"
          >
            <option value="">항목 선택</option>
            <option value="주거비">주거비</option>
            <option value="관리비·가스">관리비·가스</option>
            <option value="보험료">보험료</option>
            <option value="통신비">통신비</option>
            <option value="청약저축">청약저축</option>
            <option value="식비·생필품">식비·생필품</option>
            <option value="OTT">OTT</option>
            <option value="보육료">보육료</option>
            <option value="어린이집 추가납부">어린이집 추가납부</option>
            <option value="장난감·용품">장난감·용품</option>
            <option value="비상금 사용">비상금 사용</option>
            <option value="기타">기타</option>
          </select>

          <label>상세 내용</label>
          <input
            id="expenseTitle"
            type="text"
            placeholder="예: 마트 장보기, 아파트 대출"
            required
            style="width:100%; box-sizing:border-box; margin:8px 0 16px; padding:12px; border:1px solid #e6d8c8; border-radius:10px;"
          >

          <label>결제 금액</label>
          <input
            id="expenseAmount"
            type="number"
            min="1"
            placeholder="예: 85000"
            required
            style="width:100%; box-sizing:border-box; margin:8px 0 16px; padding:12px; border:1px solid #e6d8c8; border-radius:10px;"
          >

          <label>결제일</label>
          <input
            id="expenseDate"
            type="date"
            value="${startDate}"
            min="${startDate}"
            max="${endDate === `${year + 1}-01-01` ? `${year}-12-31` : `${year}-${String(month).padStart(2, "0")}-${String(new Date(year, month, 0).getDate()).padStart(2, "0")}`}"
            required
            style="width:100%; box-sizing:border-box; margin:8px 0 16px; padding:12px; border:1px solid #e6d8c8; border-radius:10px;"
          >

          <label>메모 (선택)</label>
          <input
            id="expenseMemo"
            type="text"
            placeholder="추가로 기록할 내용"
            style="width:100%; box-sizing:border-box; margin:8px 0 16px; padding:12px; border:1px solid #e6d8c8; border-radius:10px;"
          >

          <button
            type="submit"
            style="width:100%; padding:14px; border:0; border-radius:12px; background:#8a5a2b; color:white; font-size:15px;"
          >
            지출 저장하기
          </button>
        </form>
      </section>

      <section class="card">
        <h2>💰 수입 입력</h2>
        <p style="color:#8b7a6b; font-size:13px;">
          실제로 입금된 부수입을 기록해 줘.
        </p>

        <form id="incomeForm">
          <label>수입 종류</label>
          <select
            id="incomeCategory"
            required
            style="width:100%; box-sizing:border-box; margin:8px 0 16px; padding:12px; border:1px solid #e6d8c8; border-radius:10px; background:white;"
          >
            <option value="">수입 종류 선택</option>
            <option value="기프티콘 판매">기프티콘 판매</option>
            <option value="앱테크">앱테크</option>
            <option value="공모주">공모주</option>
            <option value="기타 수입">기타 수입</option>
          </select>

          <label>상세 내용</label>
          <input
            id="incomeTitle"
            type="text"
            placeholder="예: 기프티콘 판매, 공모주 수익"
            required
            style="width:100%; box-sizing:border-box; margin:8px 0 16px; padding:12px; border:1px solid #e6d8c8; border-radius:10px;"
          >

          <label>수입 금액</label>
          <input
            id="incomeAmount"
            type="number"
            min="1"
            placeholder="예: 15000"
            required
            style="width:100%; box-sizing:border-box; margin:8px 0 16px; padding:12px; border:1px solid #e6d8c8; border-radius:10px;"
          >

          <label>입금일</label>
          <input
            id="incomeDate"
            type="date"
            value="${startDate}"
            min="${startDate}"
            max="${endDate === `${year + 1}-01-01` ? `${year}-12-31` : `${year}-${String(month).padStart(2, "0")}-${String(new Date(year, month, 0).getDate()).padStart(2, "0")}`}"
            required
            style="width:100%; box-sizing:border-box; margin:8px 0 16px; padding:12px; border:1px solid #e6d8c8; border-radius:10px;"
          >

          <label>메모 (선택)</label>
          <input
            id="incomeMemo"
            type="text"
            placeholder="추가로 기록할 내용"
            style="width:100%; box-sizing:border-box; margin:8px 0 16px; padding:12px; border:1px solid #e6d8c8; border-radius:10px;"
          >

          <button
            type="submit"
            style="width:100%; padding:14px; border:0; border-radius:12px; background:#8a5a2b; color:white; font-size:15px;"
          >
            수입 저장하기
          </button>
        </form>
      </section>

      <section class="card">
        <h2>💰 ${month}월 수입 내역</h2>

        ${
          incomes && incomes.length
            ? incomes.map(item => `
              <div style="padding:13px 0; border-bottom:1px solid #efe3d6;">
                <div style="display:flex; justify-content:space-between; gap:10px;">
                  <strong>${esc(item.title)}</strong>
                  <strong style="color:#4f8a62;">
                    +${Number(item.amount).toLocaleString("ko-KR")}원
                  </strong>
                </div>
                <p style="font-size:13px; color:#8b7a6b; margin:6px 0 0;">
                  ${esc(item.category)} · ${esc(item.transaction_date)}
                </p>
                ${
                  item.memo
                    ? `<p style="font-size:13px; color:#8b7a6b;">${esc(item.memo)}</p>`
                    : ""
                }
              </div>
                <button
                  type="button"
                  data-delete-income="${esc(item.id)}"
                  style="margin-top:8px; padding:7px 12px; border:1px solid #efe3d6; border-radius:8px; background:white; color:#b95c45;"
                >
                  삭제
                </button>
            `).join("")
            : `<p style="color:#a8988a;">아직 등록된 수입이 없어.</p>`
        }
      </section>

      <section class="card">
        <h2>📊 항목별 지출 합계</h2>
        ${
          categoryExpenseList.length
            ? categoryExpenseList.map(([category, amount]) => `
              <div style="
                display:flex;
                justify-content:space-between;
                align-items:center;
                padding:12px 0;
                border-bottom:1px solid #efe3d6;
                gap:10px;
              ">
                <span>${esc(category)}</span>
                <strong>${amount.toLocaleString("ko-KR")}원</strong>
              </div>
            `).join("")
            : `<p style="color:#a8988a;">아직 지출 내역이 없어.</p>`
        }
      </section>

      <section class="card">
        <h2>🧾 ${month}월 지출 내역</h2>

               ${
          expenses && expenses.length
            ? expenses.map(item => `
              <div style="padding:13px 0; border-bottom:1px solid #efe3d6;">
                <div style="display:flex; justify-content:space-between; gap:10px;">
                  <strong>${esc(item.title)}</strong>
                  <strong>${Number(item.amount).toLocaleString("ko-KR")}원</strong>
                </div>
                <p style="font-size:13px; color:#8b7a6b; margin:6px 0 0;">
                  ${esc(item.category)} · ${esc(item.transaction_date)}
                </p>
                ${
                  item.memo
                    ? `<p style="font-size:13px; color:#8b7a6b;">${esc(item.memo)}</p>`
                    : ""
                }
                <button
                  type="button"
                  data-delete-expense="${esc(item.id)}"
                  style="margin-top:8px; padding:7px 12px; border:1px solid #efe3d6; border-radius:8px; background:white; color:#b95c45;"
                >
                  삭제
                </button>
              </div>
            `).join("")
            : `<p style="color:#a8988a;">아직 등록된 지출이 없어. 이 달의 예산은 ${monthlyBudget.toLocaleString("ko-KR")}원이야.</p>`
        }
      </section>
    </main>
  `;
  
  document.querySelector("#monthBack").onclick = openBudget;
    document.querySelectorAll("[data-delete-expense]").forEach(button => {
    button.onclick = async () => {
      const expenseId = button.dataset.deleteExpense;

      if (!confirm("이 지출 내역을 삭제할까? 삭제하면 되돌릴 수 없어.")) {
        return;
      }

      const { error: deleteError } = await supabase
        .from("budget_transactions")
        .delete()
        .eq("id", expenseId)
        .eq("family_id", currentFamilyId)
        .eq("type", "expense");

      if (deleteError) {
        alert("지출을 삭제하지 못했어요: " + deleteError.message);
        return;
      }

      alert("지출 내역을 삭제했어.");
      openBudgetMonth(month);
    };
  });


    document.querySelectorAll("[data-delete-income]").forEach(button => {
    button.onclick = async () => {
      const incomeId = button.dataset.deleteIncome;

      if (!confirm("이 수입 내역을 삭제할까? 삭제하면 되돌릴 수 없어.")) {
        return;
      }

      const { error: deleteError } = await supabase
        .from("budget_transactions")
        .delete()
        .eq("id", incomeId)
        .eq("family_id", currentFamilyId)
        .eq("type", "income");

      if (deleteError) {
        alert("수입을 삭제하지 못했어요: " + deleteError.message);
        return;
      }

      alert("수입 내역을 삭제했어.");
      openBudgetMonth(month);
    };
  });
  document.querySelector("#incomeForm").onsubmit = async (event) => {
    event.preventDefault();

    const category = document.querySelector("#incomeCategory").value;
    const title = document.querySelector("#incomeTitle").value.trim();
    const amount = Number(document.querySelector("#incomeAmount").value);
    const transactionDate = document.querySelector("#incomeDate").value;
    const memo = document.querySelector("#incomeMemo").value.trim();

    if (!category || !title || amount <= 0 || !transactionDate) {
      alert("수입 종류, 내용, 금액, 입금일을 확인해 줘.");
      return;
    }

    if (transactionDate < startDate || transactionDate >= endDate) {
      alert("선택한 달에 해당하는 입금일을 입력해 줘.");
      return;
    }

    const { error: insertError } = await supabase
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

    if (insertError) {
      alert("수입을 저장하지 못했어요: " + insertError.message);
      return;
    }

    alert("수입이 저장됐어!");
    openBudgetMonth(month);
  };
  
  document.querySelector("#expenseForm").onsubmit = async (event) => {
    event.preventDefault();

    const category = document.querySelector("#expenseCategory").value;
    const title = document.querySelector("#expenseTitle").value.trim();
    const amount = Number(document.querySelector("#expenseAmount").value);
    const transactionDate = document.querySelector("#expenseDate").value;
    const memo = document.querySelector("#expenseMemo").value.trim();

    if (!category || !title || amount <= 0 || !transactionDate) {
      alert("지출 항목, 내용, 금액, 결제일을 확인해 줘.");
      return;
    }

    if (transactionDate < startDate || transactionDate >= endDate) {
      alert("선택한 달에 해당하는 결제일을 입력해 줘.");
      return;
    }

    const { error: insertError } = await supabase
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

    if (insertError) {
      alert("지출을 저장하지 못했어요: " + insertError.message);
      return;
    }

    alert("지출이 저장됐어!");
    openBudgetMonth(month);
  };
}



// ===== 카드 / 멤버십 관리 =====
async function openCardsMembership() {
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
      <main class="shell">
        ${appHeader("cards")}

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
      <main class="shell">
        ${appHeader("deals")}
        <button class="back-button" id="hot-deals-back">← 홈으로</button>

        <section class="card">
          <div class="eyebrow">OUR FAMILY HOT DEALS</div>
          <h2>🔥 핫딜정리</h2>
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
    setSession(user = { id: "preview-user" }, familyId = "preview-family") {
      currentUser = user;
      currentFamilyId = familyId;
    }
  };
}

start();
