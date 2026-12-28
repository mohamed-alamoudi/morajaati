import { loadContent, readProgress, saveProgress } from "./store.js";
const $ = (i) => document.getElementById(i),
  C = { db: "قواعد البيانات", se: "هندسة البرمجيات", web: "برمجة ويب" },
  NAME = { quiz: "اختبار", lesson: "الشروحات", term: "المصطلحات", focus: "المراجعات" },
  UNIT = { quiz: "سؤال", lesson: "نقطة", term: "مصطلح", focus: "بطاقة" };
const TOTAL = { db: 9, se: 8, web: 3 },
  KIND = { key: "نقطة مهمة", asked: "طلبت تركّز عليها", wrong: "غلطت فيها" };
const e = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";"),
  nl = (s) => e(s).replace(/\n/g, "<br>");
const EX = [
  ["حاضر العالم الإسلامي", "2027-01-04T12:00"],
  ["قواعد البيانات", "2027-01-12T11:30"],
  ["النظم الإسلامية", "2027-01-14T09:00"],
  ["برمجة ويب", "2027-01-16T09:00"],
  ["هندسة البرمجيات", "2027-01-20T09:00"],
];
const GAP = [0, 1, 2, 4, 7],
  DAY = 864e5;
let items = [],
  blocks = [],
  prog = {},
  plan = {},
  loaded = false,
  failed = false,
  R = { v: "home", c: null, b: null },
  S = null;
const mid = (t) => {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    return +d;
  },
  P = (i) => prog[i.id] || {},
  due = (i) => !P(i).due || P(i).due <= Date.now();
const shuf = (a) => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const say = (t) => {
  $("msg").textContent = t;
  $("msg").hidden = false;
  clearTimeout(say.t);
  say.t = setTimeout(() => ($("msg").hidden = true), 3500);
};
function save(id, p) {
  prog[id] = p;
  if (!saveProgress(prog)) say("المتصفح مش سامح بحفظ التقدم");
}
function mark(i, ok) {
  const o = P(i),
    b = ok ? Math.min((o.box || 0) + 1, 4) : 0,
    run = ok ? (o.run || 0) + 1 : 0;
  save(i.id, {
    box: b,
    run,
    due: ok ? mid(Date.now()) + GAP[b] * DAY : Date.now(),
    seen: (o.seen || 0) + 1,
    wrong: (o.wrong || 0) + (ok ? 0 : 1),
    weak: ok ? !!o.weak && run < 2 : true,
    last: Date.now(),
  });
}
const pool = (v, c, b) =>
  v === "lesson"
    ? blocks.filter((x) => x.course === c && (!b || x.id === b)).flatMap((x) => x.points || [])
    : items.filter((i) => i.type === v && i.course === c && (!b || i.block === b));
const cards = (c, b) => [
  ...pool("focus", c, b),
  ...items.filter((i) => i.type !== "focus" && P(i).weak && i.course === c && (!b || i.block === b)),
];
const get = (v, c, b) => (v === "focus" ? cards(c, b) : pool(v, c, b));
function go(r) {
  R = r;
  S = null;
  draw();
  scrollTo(0, 0);
}
function draw() {
  document
    .querySelectorAll("nav button")
    .forEach((b) =>
      b.dataset.v === (R.v === "focus" ? "home" : R.v)
        ? b.setAttribute("aria-current", "page")
        : b.removeAttribute("aria-current"),
    );
  $("home").hidden = R.v !== "home";
  $("page").hidden = R.v === "home";
  if (R.v === "home") home();
  else page();
}
function courses(v) {
  return Object.keys(C)
    .map((c) => {
      const n = get(v, c).length,
        d = v === "focus" ? get(v, c).filter(due).length : 0;
      return `<button data-c="${c}" ${n ? "" : "disabled"}><b>${C[c]}</b><span>${n ? (v === "focus" ? (d ? `عليك ${d} اليوم` : "خلصت اللي عليك") : `${blocks.filter((b) => b.course === c && get(v, c, b.id).length).length} مواضيع`) : "بتنفتح لما تنجز منها يوم"}</span><em>${n} ${UNIT[v]}</em></button>`;
    })
    .join("");
}
function home() {
  const n = Object.values(plan.done || {}).reduce((a, b) => a + b, 0),
    all = Object.values({ ...TOTAL, ...plan.total }).reduce((a, b) => a + b, 0);
  $("say").textContent =
    failed && !loaded
      ? "ما قدرت أحمّل. افحص النت وافتح الصفحة من جديد."
      : !loaded
        ? "بحمّل دراستك…"
        : n
          ? `أنجزت ${n} من ${all} يوم.`
          : "أول يوم إلك بالخطة. يلا نبدأ.";
  $("prog").innerHTML = Object.keys(C)
    .map((c) => {
      const t = plan.total?.[c] || TOTAL[c],
        d = plan.done?.[c] || 0;
      return `<div style="margin-bottom:16px"><div class="line"><b>${C[c]}</b><span class="soft">${d} من ${t} أيام</span></div><div class="bar"><i style="width:${(d / t) * 100}%"></i></div></div>`;
    })
    .join("");
  const now = mid(Date.now());
  $("exams").innerHTML =
    EX.filter((x) => +new Date(x[1]) > Date.now())
      .map((x) => {
        const t = new Date(x[1]),
          k = Math.round((mid(t) - now) / DAY);
        return `<div class="exam line"><span>${x[0]}<br><span class="soft">${t.getDate()}/${t.getMonth() + 1} الساعة ${t.getHours()}:${String(t.getMinutes()).padStart(2, "0")}</span></span><b>${k === 0 ? "اليوم" : k === 1 ? "بكرة" : k === 2 ? "يومين" : k + (k < 11 ? " أيام" : " يوم")}</b></div>`;
      })
      .join("") || '<p class="none">خلصت الفاينلات.</p>';
  $("rev").innerHTML = courses("focus");
}
const crumb = (t, x) => `<div class="crumb"><button data-a="back">رجوع</button><h2>${t}</h2></div>${x || ""}`;
function page() {
  const el = $("page"),
    { v, c, b } = R;
  if (S) return play();
  if (!c) {
    el.innerHTML = `<h2>${NAME[v]}</h2><p class="soft" style="margin-bottom:12px">اختار المادة</p><div class="pick">${courses(v)}</div>`;
    return;
  }
  if (!b) {
    const all = get(v, c);
    el.innerHTML = crumb(
      e(C[c]),
      `<p class="soft" style="margin-bottom:12px">اختار الموضوع</p><div class="pick">${v !== "lesson" && all.length ? `<button data-b="*"><b>كل المواضيع</b><span>${v === "quiz" ? "10 أسئلة مخلوطة وعلامة" : "كلهم سوا"}</span><em>${all.length} ${UNIT[v]}</em></button>` : ""}${
        blocks
          .filter((x) => x.course === c)
          .map((x) => {
            const n = get(v, c, x.id).length;
            return n
              ? `<button data-b="${e(x.id)}"><b class="en" style="text-align:right">${e(x.title)}</b><span>${e(x.titleAr)}</span><em>${n} ${UNIT[v]}</em></button>`
              : "";
          })
          .join("") || '<p class="none">لسا ما في مواضيع هون.</p>'
      }</div>`,
    );
    return;
  }
  const bl = blocks.find((x) => x.id === b),
    t = bl ? `<span class="en">${e(bl.title)}</span>` : "كل المواضيع";
  if (v === "term") {
    el.innerHTML = crumb(
      t,
      get(v, c, b === "*" ? null : b)
        .map(
          (i) =>
            `<div class="term"><b class="en">${e(i.en)}</b><p style="font-size:18px;font-weight:600">${e(i.ar)}</p><p>${e(i.simple)}</p>${i.ex ? `<p class="soft">مثال: ${e(i.ex)}</p>` : ""}${i.say ? `<p class="en soft">${e(i.say)}</p>` : ""}</div>`,
        )
        .join(""),
    );
    return;
  }
  if (v === "lesson") {
    el.innerHTML = crumb(
      t,
      `<p class="soft" style="margin-bottom:16px">${e(bl?.titleAr)}${bl?.src ? ` · <span class="en">${e(bl.src)}</span>` : ""}</p>${(
        bl?.points || []
      )
        .map(
          (p) =>
            `<article class="pt"><h3 class="en">${e(p.h)}</h3>${p.en ? `<p class="en">${nl(p.en)}</p>` : ""}${p.ar ? `<p><b>بالعربي:</b> ${nl(p.ar)}</p>` : ""}${p.simple ? `<p class="box"><b>ببساطة:</b> ${nl(p.simple)}</p>` : ""}${p.ex ? `<p><b>مثال:</b> ${nl(p.ex)}</p>` : ""}${p.code ? `<pre>${e(p.code)}</pre>` : ""}${
              p.table
                ? `<div class="wrap"><table><tr>${(p.table.head || []).map((x) => `<th>${e(x)}</th>`).join("")}</tr>${(
                    p.table.rows || []
                  )
                    .map(
                      (r) =>
                        `<tr>${String(typeof r === "string" ? r : (r || []).join("|"))
                          .split("|")
                          .map((x) => `<td>${e(x)}</td>`)
                          .join("")}</tr>`,
                    )
                    .join("")}</table></div>`
                : ""
            }${p.exam ? `<div class="exm"><b>للامتحان</b><p class="en">${e(p.exam)}</p><p>${e(p.examAr)}</p></div>` : ""}${p.warn ? `<p class="warn"><b>انتبه:</b> ${nl(p.warn)}</p>` : ""}${p.asked ? `<mark>سألت عنها</mark><p>${nl(p.asked)}</p>` : ""}</article>`,
        )
        .join("")}<button class="go" data-a="quizthis" style="width:100%;margin-top:8px">اختبر حالك بهالموضوع</button>`,
    );
  }
}
function begin() {
  const a = get(R.v, R.c, R.b === "*" ? null : R.b);
  if (!a.length) return;
  let q;
  if (R.v === "quiz") q = shuf(a).slice(0, 10);
  else {
    const d = a.filter(due),
      w = d.filter((i) => P(i).weak);
    q = d.length ? [...shuf(w), ...shuf(d.filter((i) => !w.includes(i)))] : shuf(a);
    q = q.slice(0, 20);
  }
  S = { q: q.map((i) => i.id), k: 0, open: false, pick: null, quiz: R.v === "quiz", ok: 0, total: q.length };
  draw();
  scrollTo(0, 0);
}
function play() {
  const el = $("page");
  if (S.k >= S.q.length) {
    el.innerHTML = `<div class="idx">${S.quiz ? `<p class="big">${Math.round((S.ok / S.total) * 100)} من 100</p><p>جاوبت ${S.ok} من ${S.total} صح.${S.ok < S.total ? " الغلط انضاف للمراجعات." : ""}</p>` : `<p class="big">خلصت المراجعة</p><p>راجعت ${S.total} بطاقة.</p>`}</div><button class="go" data-a="back" style="width:100%">ارجع للمواضيع</button>`;
    return;
  }
  const i = items.find((x) => x.id === S.q[S.k]);
  if (!i) {
    S.k++;
    return play();
  }
  const bl = blocks.find((x) => x.id === i.block),
    head = `<div class="crumb" style="justify-content:space-between"><button data-a="back">إنهاء</button><span class="soft">${S.k + 1} من ${S.q.length}</span></div><div class="bar"><i style="width:${(S.k / S.q.length) * 100}%"></i></div>`;
  const tag = `<small class="en">${e(bl?.title || "")}</small>`,
    mk =
      i.type === "focus" && i.kind ? `<mark>${KIND[i.kind] || ""}</mark>` : P(i).weak ? "<mark>غلطت فيها</mark>" : "";
  if (i.type === "quiz") {
    const d = S.pick !== null;
    el.innerHTML =
      head +
      `<div class="idx">${tag}${mk}<p class="en" style="font-size:19px;font-weight:600">${e(i.q)}</p><p>${e(i.qAr)}</p>${i.code ? `<pre class="en box">${e(i.code)}</pre>` : ""}<div class="opts">${(i.options || []).map((o, n) => `<button data-o="${n}" ${d ? "disabled" : ""} class="${d && n === i.answer ? "yes" : d && n === S.pick ? "bad" : ""}">${e(o)}</button>`).join("")}</div>${d ? `<div class="box"><b style="color:var(--${S.pick === i.answer ? "ok" : "no"})">${S.pick === i.answer ? "صح" : "غلط"}.</b> ${e(i.why)}</div>` : ""}</div>${d ? '<button class="go" data-a="next" style="width:100%">التالي</button>' : ""}`;
    return;
  }
  const f = i.type === "focus",
    q = f ? `<p class="big">${e(i.q)}</p>` : `<p class="big en">${e(i.en)}</p>`,
    a = f
      ? `<p style="font-size:18px">${nl(i.a)}</p>${i.en ? `<p class="en box">${nl(i.en)}</p>` : ""}`
      : `<p class="big">${e(i.ar)}</p><p>${e(i.simple)}</p>`;
  el.innerHTML =
    head +
    `<div class="idx ruled">${tag}${mk}${q}${S.open ? a : '<p class="soft">جاوب براسك، وبعدها شوف الجواب.</p>'}</div>${S.open ? '<div class="acts"><button data-a="no">ما عرفتها</button><button class="go" data-a="yes">عرفتها</button></div>' : '<button class="go" data-a="flip" style="width:100%">شوف الجواب</button>'}`;
}
$("rev").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-c]");
  if (b) go({ v: "focus", c: b.dataset.c, b: null });
});
document.querySelector("nav").addEventListener("click", (ev) => {
  const b = ev.target.closest("button");
  if (b) go({ v: b.dataset.v, c: null, b: null });
});
$("page").addEventListener("click", (ev) => {
  const b = ev.target.closest("button");
  if (!b) return;
  const a = b.dataset.a;
  if (b.dataset.c) return go({ ...R, c: b.dataset.c });
  if (b.dataset.b) {
    go({ ...R, b: b.dataset.b });
    if (R.v === "quiz" || R.v === "focus") begin();
    return;
  }
  if (a === "quizthis") {
    go({ v: "quiz", c: R.c, b: R.b });
    if (get("quiz", R.c, R.b).length) begin();
    else {
      go({ v: "quiz", c: R.c, b: null });
      say("لسا ما في أسئلة لهالموضوع");
    }
    return;
  }
  if (a === "back") {
    if (R.b) go({ ...R, b: null });
    else go(R.v === "focus" ? { v: "home", c: null, b: null } : { ...R, c: null });
    return;
  }
  if (!S) return;
  const i = items.find((x) => x.id === S.q[S.k]),
    step = () => {
      S.k++;
      S.open = false;
      S.pick = null;
      play();
      scrollTo(0, 0);
    };
  if (b.dataset.o !== undefined) {
    if (S.pick !== null) return;
    S.pick = +b.dataset.o;
    const ok = S.pick === i.answer;
    if (ok) S.ok++;
    mark(i, ok);
    if (!ok && !S.quiz) S.q.push(i.id);
    play();
  } else if (a === "flip") {
    S.open = true;
    play();
  } else if (a === "yes") {
    mark(i, true);
    step();
  } else if (a === "no") {
    mark(i, false);
    S.q.push(i.id);
    step();
  } else if (a === "next") step();
});

prog = readProgress();
home();
function show(c) {
  items = [...c.items].sort((a, b) => a.id.localeCompare(b.id));
  blocks = [...c.blocks].sort((a, b) => a.id.localeCompare(b.id));
  plan = c.plan || {};
  loaded = true;
  failed = false;
  if (!S) draw();
}
const refresh = () =>
  loadContent(show).then((ok) => {
    if (!ok && !loaded) {
      failed = true;
      draw();
    }
  });
refresh();
// كل ما ترجع للتطبيق أو يرجع النت، شوف إذا في محتوى جديد
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});
addEventListener("online", refresh);
// زر التثبيت (Android / Chrome / Edge)
let ask = null;
addEventListener("beforeinstallprompt", (ev) => {
  ev.preventDefault();
  ask = ev;
  $("install").hidden = false;
});
$("install").addEventListener("click", async () => {
  if (!ask) return;
  ask.prompt();
  await ask.userChoice;
  ask = null;
  $("install").hidden = true;
});
addEventListener("appinstalled", () => ($("install").hidden = true));
// لما تنحفظ كل الملفات على الجهاز، بيبيّن إنه جاهز بدون نت
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js")
    .then(() => navigator.serviceWorker.ready)
    .then(() => caches.match("./data/content.json"))
    .then((c) => ($("net").hidden = !c))
    .catch(() => {});
navigator.storage?.persist?.();
