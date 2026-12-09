"use strict";
const studio = window.STUDIO;
const courses = window.TIMETABLE;
const books = { ...window.SCIENCE, ...window.HUMANITIES };
const main = document.getElementById("main");
const symbols = {
  math: "∫",
  english: "Aa",
  it: "⌘",
  ai: "ƒ",
  sports: "◎",
  policy: "§",
  ethics: "§",
  history: "史",
  psych: "ψ",
  frontier: "∆",
};
const course = (id) => courses.find((c) => c.id === id);
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (k) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        k
      ],
  );
const aCourse = (id, t = "") =>
  '<a class="under" href="#course/' +
  id +
  '">' +
  esc(t || course(id).name) +
  "</a>";
const storeKey = "finals-study-studio-v1";
let flags = {},
  dates = {},
  localSave = true;
try {
  const s = JSON.parse(localStorage.getItem(storeKey) || "{}");
  flags = s.flags || {};
  dates = s.dates || {};
} catch {
  localSave = false;
}
function save() {
  try {
    localStorage.setItem(storeKey, JSON.stringify({ flags, dates }));
    return true;
  } catch {
    localSave = false;
    tell("浏览器未允许储存，当前标记只在此页面有效");
    return false;
  }
}
let timer;
function tell(t) {
  clearTimeout(timer);
  document.querySelector("#toast").textContent = t;
  timer = setTimeout(
    () => (document.querySelector("#toast").textContent = ""),
    2800,
  );
}
const today = new Intl.DateTimeFormat("sv-SE", {
  timeZone: studio.zone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());
const todayWeek = Math.min(
  studio.weeks,
  Math.max(
    1,
    1 +
      Math.floor(
        (Date.parse(today + "T00:00:00Z") -
          Date.parse(studio.termStart + "T00:00:00Z")) /
          604800000,
      ),
  ),
);
const dateShort = (d) => d.slice(5).replace("-", ".");
const schoolEvents = studio.events;
function allEvents() {
  return schoolEvents
    .concat(
      Object.entries(dates)
        .filter(([id, d]) => course(id) && /^\d{4}-\d{2}-\d{2}$/.test(d))
        .map(([id, date]) => ({
          id,
          date,
          type: "自行登记",
          label: course(id).name + " · 个人考期",
          note: "本机手动记录，可在课程页更新。",
        })),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}
function when(e) {
  return (
    dateShort(e.date) + (e.before ? " 前" : e.end ? "–" + dateShort(e.end) : "")
  );
}
function courseRow(c) {
  return (
    '<a class="c-row" href="#course/' +
    c.id +
    '"><span aria-hidden="true" class="glyph ' +
    (c.kind === "考查" ? "gold" : "") +
    '">' +
    symbols[c.id] +
    "</span><span><strong>" +
    esc(c.name) +
    "</strong><small>" +
    c.kind +
    " · " +
    books[c.id].drills.length +
    ' 道自测</small></span><span class="plus" aria-hidden="true">›</span></a>'
  );
}
function crumb(h = "home", t = "复习总览") {
  return '<a class="crumb" href="#' + h + '">‹ ' + t + "</a>";
}
function home() {
  let es = allEvents().filter((e) => (e.end || e.date) >= today);
  const upcoming = es.length > 0;
  if (!upcoming) es = allEvents().slice(-3);
  return (
    '<div class="wrap"><section class="hero"><div class="hero-copy"><div class="sup">' +
    esc(studio.label) +
    '</div><h1>期末研习室</h1><p>挑一门课，翻开习题，用自己的答案核对思路。</p><a class="primary" href="#course/math/q-1">开始高数自测</a></div><figure><img src="bench.webp" width="1320" height="880" alt="方格图纸上的游标卡尺和金属齿轮，自动化实训主题概念摄影"><figcaption>自动化实训 · 概念摄影</figcaption></figure></section><dl class="facts"><div><dt>示例课程</dt><dd>' +
    courses.length +
    "</dd></div><div><dt>考试课程</dt><dd>" +
    courses.filter((c) => c.kind === "考试").length +
    "</dd></div><div><dt>考查课程</dt><dd>" +
    courses.filter((c) => c.kind === "考查").length +
    '</dd></div></dl><div class="split"><section><div class="section-title"><h2>我的复习科目</h2><a class="under" href="#courses">按课表查看</a></div><div class="rows course-list">' +
    courses.map(courseRow).join("") +
    '</div></section><aside class="agenda"><h2>' +
    (upcoming ? "示例日程与记录" : "示例安排与记录") +
    "</h2>" +
    es
      .slice(0, 3)
      .map(
        (e) =>
          '<a class="agenda-item" href="#course/' +
          e.id +
          '"><time>' +
          when(e) +
          "</time><b>" +
          esc(e.label) +
          "</b><small>" +
          esc(e.type) +
          "</small></a>",
      )
      .join("") +
    '<a class="under" href="#sources/dates">看考期和资料出处</a></aside></div></div>'
  );
}
let filter = "全部",
  search = "",
  week = todayWeek;
function inWeek(slot, w) {
  const half = slot.split("·")[1] || "";
  if (half.includes("未注明")) return true;
  if (
    (half.includes("单周") && w % 2 === 0) ||
    (half.includes("双周") && w % 2 === 1)
  )
    return false;
  return (half.match(/\d+(?:[–-]\d+)?/g) || []).some((piece) => {
    const [first, last = first] = piece.split(/[–-]/).map(Number);
    return w >= first && w <= last;
  });
}
function rowsFor() {
  return courses.filter(
    (c) =>
      (filter === "全部" || c.kind === filter) &&
      (c.name + books[c.id].lead).toLowerCase().includes(search.toLowerCase()),
  );
}
function weekly() {
  const days = ["周一", "周二", "周三", "周四", "周五"];
  return days
    .map((day) => {
      let slots = [];
      for (const c of courses)
        for (const s of c.slots)
          if (s.startsWith(day) && inWeek(s, week))
            slots.push({ id: c.id, slot: s });
      slots.sort(
        (a, b) =>
          Number(a.slot.match(/第(\d+)/)?.[1]) -
          Number(b.slot.match(/第(\d+)/)?.[1]),
      );
      return (
        '<div class="calendar-row"><b>' +
        day +
        "</b><div>" +
        (slots.length
          ? slots
              .map(
                (s) =>
                  "<div>" +
                  aCourse(s.id) +
                  ' <span class="subtle">' +
                  esc(s.slot.replace(day, "").split(" · ")[0]) +
                  (s.slot.includes("未注明") ? " · 起止周待核" : "") +
                  "</span></div>",
              )
              .join("")
          : '<span class="subtle">本周未安排课程</span>') +
        "</div></div>"
      );
    })
    .join("");
}
function catalog() {
  return (
    '<div class="wrap page">' +
    crumb() +
    '<h1>课程册</h1><p class="intro">这里展示虚构课表。可以按科目查找自测，也可以按教学周查看单双周和短期课程。</p><label>查找课程 <input id="search" class="search" type="search" placeholder="输入课程名称" value="' +
    esc(search) +
    '"></label><div class="filters">' +
    ["全部", "考试", "考查"]
      .map(
        (k) =>
          '<button class="chip" data-filter="' +
          k +
          '" aria-pressed="' +
          (filter === k) +
          '">' +
          k +
          "</button>",
      )
      .join("") +
    '</div><div class="rows catalog" id="catalog-list">' +
    rowsFor().map(courseRow).join("") +
    '</div><section class="block" style="margin-top:34px"><div class="section-title"><h2>一周课表</h2><label>教学周 <select id="week">' +
    Array.from(
      { length: studio.weeks },
      (_, i) =>
        '<option value="' +
        (i + 1) +
        '" ' +
        (week === i + 1 ? "selected" : "") +
        ">第 " +
        (i + 1) +
        " 周</option>",
    ).join("") +
    '</select></label></div><p class="subtle">这里是上课节次。考试安排另见「考情与资料」。</p><div id="weekly">' +
    weekly() +
    "</div></section></div>"
  );
}
const stateLabel = (k) =>
  ({ retry: "已加入错题本", done: "已掌握" })[flags[k]] || "";
function question(c, d, i) {
  const key = c.id + "-" + (i + 1);
  return (
    '<article class="drill" id="q-' +
    (i + 1) +
    '"><span class="tiny">自编练习 ' +
    String(i + 1).padStart(2, "0") +
    "</span><h3>" +
    esc(d.q) +
    "</h3><details><summary>查看参考与核对方法</summary><p>" +
    esc(d.a) +
    '</p><div class="actions"><button class="soft" data-mark="retry" data-key="' +
    key +
    '">再练一次</button><button class="soft" data-mark="done" data-key="' +
    key +
    '">已掌握</button></div></details><span class="status" role="status" data-status="' +
    key +
    '">' +
    stateLabel(key) +
    "</span></article>"
  );
}
function detail(c) {
  const b = books[c.id],
    events = allEvents().filter((e) => e.id === c.id);
  return (
    '<div class="wrap page">' +
    crumb("courses", "返回课程册") +
    '<section class="banner"><span class="kind">' +
    c.kind +
    "课程 · " +
    esc(c.field) +
    "</span><h1>" +
    esc(c.name) +
    "</h1><p>" +
    esc(b.lead) +
    '</p></section><div class="cols"><div><section class="block"><h2>这门课怎么复习</h2><ul class="evidence">' +
    b.evidence.map((t) => "<li>" + esc(t) + "</li>").join("") +
    '</ul></section><section class="block" id="practice"><div class="section-title"><h2>合上笔记，试一题</h2><span class="subtle">' +
    b.drills.length +
    ' 道</span></div><p class="subtle">本项目原创自测。先写或说出答案，再展开核对。</p>' +
    b.drills.map((q, i) => question(c, q, i)).join("") +
    '</section></div><aside><section class="sidebox"><h3>上课与考核</h3>' +
    c.slots.map((s) => "<p>" + esc(s) + "</p>").join("") +
    '<p class="subtle">来源：' +
    esc(c.source) +
    "</p>" +
    (events.length
      ? events
          .map(
            (e) =>
              "<p><b>" +
              when(e) +
              " · " +
              esc(e.type) +
              "</b><br>" +
              esc(e.note) +
              "</p>",
          )
          .join("")
      : "<p><b>尚未登记个人考试日期</b></p>") +
    '<details><summary>登记教师通知的考期</summary><form id="dateform"><label>日期<input type="date" id="examdate" required value="' +
    esc(dates[c.id] || "") +
    '"></label><button class="secondary">保存到本机</button> ' +
    (dates[c.id]
      ? '<button type="button" class="linkbtn" id="remove-date">清除个人日期</button>'
      : "") +
    '</form></details></section><section class="sidebox"><h3>资料出处</h3><ul>' +
    b.refs.map((x) => "<li>" + esc(x) + "</li>").join("") +
    '</ul><a class="under" href="#sources">打开考情与资料</a></section><section class="sidebox"><h3>我的试卷夹</h3><p class="subtle">把已有卷子存到本机，按科目和性质归档。文件仅保存在当前浏览器。</p><ul id="paper-list" class="filelist"></ul><details id="file-form"><summary>添加试卷或通知</summary><label>资料性质<select id="filekind"><option>本校往年卷</option><option>本学期通知</option><option>课堂练习</option><option>外校参考卷</option></select></label><label>学年或学期（可空）<input id="fileyear" maxlength="36" placeholder="如 2025–2026 第一学期"></label><label>选择 PDF 或图片<input type="file" id="file" accept=".pdf,.png,.jpg,.jpeg,.webp" ></label><button class="secondary" id="add-paper">保存资料</button></details></section></aside></div></div>'
  );
}
function sources() {
  const sections = {
    dates: "考核日程",
    papers: "试卷与考情",
    school: "专业参考",
  };
  const requested = location.hash.split("/")[1];
  const section = Object.hasOwn(sections, requested) ? requested : "dates";
  const tabs = Object.entries(sections)
    .map(
      ([key, name]) =>
        '<a class="chip" aria-pressed="' +
        (section === key) +
        '" href="#sources/' +
        key +
        '">' +
        name +
        "</a>",
    )
    .join("");
  const events = allEvents()
    .map(
      (event) =>
        '<div class="calendar-row"><time>' +
        when(event) +
        "</time><div><b>" +
        esc(event.label) +
        " · " +
        esc(event.type) +
        "</b><span>" +
        esc(event.note) +
        "</span><br>" +
        aCourse(event.id) +
        "</div></div>",
    )
    .join("");
  const paperCards = window.SCHOOL.filter((x) => x.tag.includes("外校"))
    .map(sourceCard)
    .join("");
  const referenceCards = window.SCHOOL.filter((x) => !x.tag.includes("外校"))
    .map(sourceCard)
    .join("");
  const panels = {
    dates:
      '<section class="block"><h2>演示日程与个人记录</h2>' +
      events +
      '<div class="empty"><h3>登记自己的考试时间</h3><p>示例日期展示日程功能。请在任课教师或学校教务系统确认实际考期，再到课程页登记。</p><a class="under" href="#courses">打开课程册</a></div></section>',
    papers:
      '<section class="block"><h2>试卷从哪里来</h2><div class="sources">' +
      paperCards +
      '<article class="source"><small>本机试卷夹</small><h3>按科目保管自己的复习资料</h3><p>在课程页添加 PDF 或图片，并记录资料性质及学年。只有发布方的公开原件可作为核验真题的依据。</p><a class="under" href="#courses">选一门课</a></article></div></section>',
    school:
      '<section class="block"><h2>给自动化方向的延伸阅读</h2><div class="sources">' +
      referenceCards +
      "</div></section>",
  };
  return (
    '<div class="wrap page">' +
    crumb() +
    '<h1>考情与资料</h1><p class="intro">查演示日程、打开公开资料，或回到课程页登记自己的安排。</p><div class="filters">' +
    tabs +
    "</div>" +
    panels[section] +
    "</div>"
  );
}
function sourceCard(x) {
  return (
    '<article class="source"><small>' +
    esc(x.tag) +
    "</small><h3>" +
    esc(x.title) +
    "</h3><p>" +
    esc(x.note) +
    '</p><a class="under" href="' +
    esc(x.url) +
    '" target="_blank" rel="noopener">打开原始资料</a></article>'
  );
}
function review() {
  const wrong = [],
    done = [];
  for (const c of courses)
    books[c.id].drills.forEach((d, i) => {
      const key = c.id + "-" + (i + 1);
      if (flags[key] === "retry") wrong.push({ c, d, i });
      if (flags[key] === "done") done.push(key);
    });
  return (
    '<div class="wrap page">' +
    crumb() +
    '<h1>错题本</h1><p class="intro">待重练 ' +
    wrong.length +
    " 道，已掌握 " +
    done.length +
    " 道。展开课程里的参考答案后，可用「再练一次」把题放在这里。</p>" +
    (wrong.length
      ? wrong
          .map(
            ({ c, d, i }) =>
              '<article class="rev-row"><small class="subtle">' +
              esc(c.name) +
              " · 练习 " +
              (i + 1) +
              "</small><h3>" +
              esc(d.q) +
              '</h3><a class="under" href="#course/' +
              c.id +
              "/q-" +
              (i + 1) +
              '">重做这道题</a></article>',
          )
          .join("")
      : '<div class="empty"><h3>暂时没有待重练的题</h3><p>可以从高数的导数定义，或 AI 导论的轴承数据练习开始。</p><div class="actions">' +
        aCourse("math") +
        aCourse("ai") +
        "</div></div>") +
    '<p class="footnote">记录保存在当前设备的这个浏览器中。</p></div>'
  );
}
let currentId = null,
  rendered = false,
  renderVersion = 0;
function render() {
  ++renderVersion;
  let [page, id, anchor] = location.hash.slice(1).split("/");
  if (!["course", "sources", "courses", "review"].includes(page)) page = "home";
  if (page === "course" && !course(id)) page = "courses";
  currentId = page === "course" ? id : null;
  main.innerHTML =
    page === "home"
      ? home()
      : page === "courses"
        ? catalog()
        : page === "course"
          ? detail(course(id))
          : page === "sources"
            ? sources()
            : review();
  document.title =
    (currentId ? course(id).name + " · " : "") + studio.title + " · 开源示例";
  document.querySelectorAll("nav a").forEach((el) => {
    if (el.dataset.tab === (page === "course" ? "courses" : page))
      el.setAttribute("aria-current", "page");
    else el.removeAttribute("aria-current");
  });
  if (currentId) listFiles(id, renderVersion);
  if (rendered) {
    main.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  rendered = true;
  if (anchor && /^q-\d+$/.test(anchor)) {
    requestAnimationFrame(() =>
      document
        .getElementById(anchor)
        ?.scrollIntoView({ behavior: "instant", block: "start" }),
    );
  }
}
main.addEventListener("input", (e) => {
  if (e.target.id === "search") {
    search = e.target.value;
    document.getElementById("catalog-list").innerHTML =
      rowsFor().map(courseRow).join("") || "<p>没有找到该课程。</p>";
  }
});
main.addEventListener("change", (e) => {
  if (e.target.id === "week") {
    week = Number(e.target.value);
    document.getElementById("weekly").innerHTML = weekly();
  }
});
main.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.filter) {
    filter = b.dataset.filter;
    main
      .querySelectorAll("[data-filter]")
      .forEach((x) =>
        x.setAttribute("aria-pressed", String(x.dataset.filter === filter)),
      );
    document.getElementById("catalog-list").innerHTML =
      rowsFor().map(courseRow).join("") || "<p>没有找到该课程。</p>";
  }
  if (b.dataset.mark) {
    flags[b.dataset.key] = b.dataset.mark;
    save();
    main.querySelector('[data-status="' + b.dataset.key + '"]').textContent =
      stateLabel(b.dataset.key);
  }
  if (b.id === "remove-date") {
    delete dates[currentId];
    if (save()) tell("已清除个人日期");
    render();
  }
  if (b.id === "add-paper") await addFile();
  if (b.dataset.paper) await showFile(b.dataset.paper);
  if (b.dataset.drop) await dropFile(b.dataset.drop);
});
main.addEventListener("submit", (e) => {
  if (e.target.id === "dateform") {
    e.preventDefault();
    dates[currentId] = document.getElementById("examdate").value;
    if (save()) tell("已登记个人考期");
    render();
  }
});
let dbPromise;
function paperDB() {
  if (!dbPromise) {
    dbPromise = new Promise((res, rej) => {
      let req = indexedDB.open("finals-study-studio-papers", 1);
      req.onupgradeneeded = () => {
        let s = req.result.createObjectStore("papers", { keyPath: "id" });
        s.createIndex("course", "course");
      };
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    }).catch((e) => {
      dbPromise = null;
      throw e;
    });
  }
  return dbPromise;
}
async function op(mode, fn) {
  const db = await paperDB();
  return new Promise((res, rej) => {
    const tx = db.transaction("papers", mode);
    const req = fn(tx.objectStore("papers"));
    tx.oncomplete = () => res(req.result);
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error);
  });
}
async function listFiles(id, version) {
  try {
    const entries = await op("readonly", (s) => s.index("course").getAll(id));
    if (renderVersion !== version) return;
    document.getElementById("paper-list").innerHTML =
      entries
        .map(
          (f) =>
            '<li><button class="linkbtn" data-paper="' +
            esc(f.id) +
            '">' +
            esc(f.name) +
            '</button><br><span class="subtle">' +
            esc(f.kind) +
            " " +
            esc(f.year) +
            '</span> <button class="linkbtn" data-drop="' +
            esc(f.id) +
            '">移除</button></li>',
        )
        .join("") || '<li class="subtle">本机还没有这门课的文件。</li>';
  } catch {
    if (renderVersion === version) {
      document.getElementById("paper-list").innerHTML =
        "<li>此浏览器不支持本机试卷夹，请换支持本地储存的浏览器。</li>";
      document.getElementById("add-paper").disabled = true;
    }
  }
}
function makePaperId() {
  if (typeof globalThis.crypto.randomUUID === "function")
    return globalThis.crypto.randomUUID();
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
async function addFile() {
  const file = document.getElementById("file").files[0],
    id = currentId,
    version = renderVersion;
  if (!file) {
    tell("请先选择 PDF 或图片");
    return;
  }
  if (
    !/\.(pdf|png|jpe?g|webp)$/i.test(file.name) ||
    file.size > 20 * 1024 * 1024
  ) {
    tell("请选择 20 MB 以内的 PDF、PNG、JPG 或 WebP");
    return;
  }
  try {
    const name = file.name,
      ext = name.split(".").pop().toLowerCase(),
      type = {
        pdf: "application/pdf",
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        png: "image/png",
        webp: "image/webp",
      }[ext];
    await op("readwrite", (s) =>
      s.put({
        id: makePaperId(),
        course: id,
        name,
        kind: document.getElementById("filekind").value,
        year: document.getElementById("fileyear").value.trim(),
        blob: file.slice(0, file.size, type),
      }),
    );
    if (renderVersion !== version) return;
    document.getElementById("file").value = "";
    document.getElementById("file-form").open = false;
    await listFiles(id, version);
    tell("资料已保存到本机");
  } catch {
    tell("保存失败，请检查浏览器储存空间");
  }
}
async function showFile(id) {
  try {
    const f = await op("readonly", (s) => s.get(id));
    if (!f) return;
    const url = URL.createObjectURL(f.blob),
      link = document.createElement("a");
    link.href = url;
    link.download = f.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch {
    tell("文件读取失败");
  }
}
async function dropFile(id) {
  if (!confirm("从本浏览器的试卷夹移除这份资料？")) return;
  try {
    await op("readwrite", (s) => s.delete(id));
    if (currentId) await listFiles(currentId, renderVersion);
    tell("已移除资料");
  } catch {
    tell("移除失败");
  }
}
document.querySelector(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  main.focus({ preventScroll: true });
  main.scrollIntoView({ block: "start", behavior: "instant" });
});
window.addEventListener("hashchange", render);
render();
