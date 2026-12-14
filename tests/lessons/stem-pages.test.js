import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { describe, it, expect, afterEach } from "vitest";
import { loadPage, loadScript, closePages } from "../helpers/load-script.js";

afterEach(closePages);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const FOLDERS = { 13: "13-stem-methods-risks", 14: "14-stem-budget", 15: "15-stem-team-schedule", 16: "16-stem-semester-review" };

function planModule() {
  const window = new JSDOM("", { runScripts: "outside-only" }).window;
  loadScript(window, "assets/stem/plan.js");
  return window.Stem.plan;
}

describe("Stem.plan · ризики", () => {
  const P = planModule();
  it("рахує рівень як добуток і відкидає значення поза 1–3", () => {
    expect(P.riskLevel(1, 2)).toMatchObject({ score: 2, level: "low" });
    expect(P.riskLevel(3, 1)).toMatchObject({ score: 3, level: "medium" });
    expect(P.riskLevel(2, 2)).toMatchObject({ score: 4, level: "medium" });
    expect(P.riskLevel(2, 3)).toMatchObject({ score: 6, level: "high", label: "високий" });
    expect(P.riskLevel(0, 2)).toBeNull();
    expect(P.riskLevel("", "")).toBeNull();
  });
  it("кожна стратегія трапляється в картках, а текст картки містить слова-підказки", () => {
    const used = new Set(P.RISKS.map(r => r.strategy));
    expect([...used].sort()).toEqual([0, 1, 2, 3]);
    for (const r of P.RISKS) {
      expect(r.text, r.id).toContain(P.PROBABILITY[r.p - 1]);
      expect(r.text, r.id).toContain(P.IMPACT[r.i - 1]);
    }
  });
});

describe("Stem.plan · кошторис", () => {
  const P = planModule();
  it("рахує суму, резерв і бюджет", () => {
    expect(P.budget([{ qty: 3, price: 95 }, { qty: 1, price: 160 }], 10)).toEqual({ subtotal: 445, reserve: 44.5, total: 489.5 });
    expect(P.budget([{ qty: 1, price: 640 }], 15).total).toBe(736);
    expect(P.budget([{ qty: "", price: 100 }, { qty: 2, price: "" }], 10).total).toBe(0);
  });
  it("найдешевший придатний вибір вміщається в ліміт, а готова теплиця з новою платою — ні", () => {
    const cheapest = {}, pricey = {};
    for (const n of P.BUDGET_NEEDS) {
      const ok = n.options.map((o, k) => ({ o, k })).filter(x => x.o.ok);
      cheapest[n.id] = ok.reduce((a, b) => (b.o.price < a.o.price ? b : a)).k;
      pricey[n.id] = ok.reduce((a, b) => (b.o.price > a.o.price ? b : a)).k;
    }
    expect(P.checkBudget(cheapest)).toMatchObject({ solved: true, complete: true, fits: true });
    const r = P.checkBudget(pricey);
    expect(r.bad).toEqual([]);
    expect(r.fits).toBe(false);
    expect(r.solved).toBe(false);
  });
  it("непридатний варіант не дає розв'язку навіть у межах ліміту", () => {
    const choice = {};
    for (const n of P.BUDGET_NEEDS) choice[n.id] = n.options.findIndex(o => o.ok);
    choice.relay = P.BUDGET_NEEDS.find(n => n.id === "relay").options.findIndex(o => !o.ok);
    const r = P.checkBudget(choice);
    expect(r.bad).toEqual(["relay"]);
    expect(r.solved).toBe(false);
    expect(P.checkBudget({}).complete).toBe(false);
  });
});

describe("Stem.plan · графік Ганта", () => {
  const P = planModule();
  const good = { study: 1, buy: 1, frame: 2, code: 2, test: 4, data: 5, pitch: 6 };
  it("приймає графік без конфліктів і рахує запас часу", () => {
    const r = P.checkSchedule(P.TASKS, good);
    expect(r.solved).toBe(true);
    expect(r.finish).toBe(6);
    expect(r.slack).toBe(2);
    expect(P.earliestFinish(P.TASKS)).toBe(6);
  });
  it("знаходить порушену залежність і вихід за дедлайн", () => {
    const r = P.checkSchedule(P.TASKS, { ...good, test: 3, pitch: 8 });
    const byId = Object.fromEntries(r.tasks.map(t => [t.id, t]));
    expect(byId.test).toMatchObject({ ok: false, reason: "dep" });
    expect(byId.pitch.ok).toBe(true);
    const late = P.checkSchedule(P.TASKS, { ...good, study: 8 });
    expect(late.tasks.find(t => t.id === "study")).toMatchObject({ ok: false, reason: "late", end: 9 });
    expect(P.checkSchedule(P.TASKS, {}).okCount).toBe(0);
  });
});

describe("Stem.plan · оцінка з 12", () => {
  const P = planModule();
  it("переводить бали в 1–12", () => {
    expect(P.grade12(0, 30)).toBe(1);
    expect(P.grade12(30, 30)).toBe(12);
    expect(P.grade12(15, 30)).toBe(6);
    expect(P.grade12(5, 0)).toBe(1);
    expect(P.gradeLevel(10)).toBe("високий");
    expect(P.gradeLevel(7)).toBe("достатній");
    expect(P.gradeLevel(4)).toBe("середній");
    expect(P.gradeLevel(3)).toBe("початковий");
  });
});

describe("сторінки уроків STEM 13–16", () => {
  for (const [n, folder] of Object.entries(FOLDERS)) {
    it("урок " + n + ": вкладки мають панелі, є бали й посилання на план учителя", async () => {
      const window = await loadPage(folder);
      const doc = window.document;
      expect(window.Lesson).toBeDefined();
      expect(window.Stem.plan).toBeDefined();
      const tabs = [...doc.querySelectorAll("nav.tabs button[data-tab]")];
      expect(tabs.length).toBeGreaterThanOrEqual(5);
      for (const b of tabs) expect(doc.querySelector("section.panel#" + b.dataset.tab), b.dataset.tab).not.toBeNull();
      expect(Number(doc.querySelector("[data-max]").textContent)).toBeGreaterThanOrEqual(15);
      expect([...doc.querySelectorAll("footer a")].map(a => a.getAttribute("href"))).toContain("teacher.html");
      expect(doc.querySelector("a.back").getAttribute("href")).toBe("../../index.html#stem");
    });
  }

  it("урок 13: картка ризику зараховується лише за точну оцінку й з'являється на матриці", async () => {
    const window = await loadPage(FOLDERS[13]);
    const doc = window.document, P = window.Stem.plan;
    const score = () => Number(doc.querySelector("[data-score]").textContent);
    const r = P.RISKS[0];
    expect(doc.querySelectorAll("#rk-matrix .cell").length).toBe(9);
    doc.querySelector('#rk-p button[data-v="' + r.p + '"]').click();
    doc.querySelector('#rk-i button[data-v="' + r.i + '"]').click();
    doc.querySelector("#rk-check").click();
    expect(score()).toBe(1);
    expect(doc.querySelectorAll("#rk-matrix .dot").length).toBe(1);
    doc.querySelector("#rk-next").click();
    const r2 = P.RISKS[1];
    doc.querySelector('#rk-p button[data-v="' + (r2.p === 1 ? 2 : 1) + '"]').click();
    doc.querySelector('#rk-i button[data-v="' + r2.i + '"]').click();
    doc.querySelector("#rk-check").click();
    expect(score()).toBe(1);
    expect(doc.querySelectorAll("#rk-matrix .dot.miss").length).toBe(1);
  });

  it("урок 13: реєстр рахує рівень ризику й підказує, чого бракує", async () => {
    const window = await loadPage(FOLDERS[13]);
    const doc = window.document;
    doc.querySelector("#reg-r1").value = "Датчик зламається";
    doc.querySelector("#reg-p1").value = "2";
    doc.querySelector("#reg-i1").value = "3";
    doc.querySelector("#reg-build").click();
    expect(doc.querySelector("#reg-out").textContent).toContain("2 × 3 = 6 (високий)");
    expect(doc.querySelector("#reg-fb").textContent).toContain("Бракує");
  });

  it("урок 14: кошторис затверджується за придатного вибору в межах ліміту", async () => {
    const window = await loadPage(FOLDERS[14]);
    const doc = window.document, P = window.Stem.plan;
    const check = doc.querySelector("#shop-check");
    expect(check.disabled).toBe(true);
    for (const n of P.BUDGET_NEEDS) {
      const k = n.options.reduce((best, o, i) => (o.ok && (best < 0 || o.price < n.options[best].price) ? i : best), -1);
      doc.querySelector('#needs button[data-need="' + n.id + '"][data-k="' + k + '"]').click();
    }
    expect(check.disabled).toBe(false);
    check.click();
    expect(Number(doc.querySelector("[data-score]").textContent)).toBe(P.BUDGET_NEEDS.length + 1);
    expect(doc.querySelector("#shop-stamp").textContent).toContain("ЗАТВЕРДЖЕНО");
  });

  it("урок 14: калькулятор власного бюджету рахує суму й резерв", async () => {
    const window = await loadPage(FOLDERS[14]);
    const doc = window.document;
    const set = (sel, v) => { const e = doc.querySelector(sel); e.value = v; e.dispatchEvent(new window.Event("input", { bubbles: true })); };
    set('#mb-rows [data-f="name"]', "Датчик");
    set('#mb-rows [data-f="qty"]', "2");
    set('#mb-rows [data-f="price"]', "100");
    expect(doc.querySelector("#mb-out").textContent).toMatch(/БЮДЖЕТ ПРОЄКТУ: 220/);
  });

  it("урок 15: правильний графік дає всі бали за табло", async () => {
    const window = await loadPage(FOLDERS[15]);
    const doc = window.document, P = window.Stem.plan;
    const good = { study: 1, buy: 1, frame: 2, code: 2, test: 4, data: 5, pitch: 6 };
    for (const t of P.TASKS) {
      const s = doc.querySelector('#gantt-grid select[data-task="' + t.id + '"]');
      s.value = String(good[t.id]);
      s.dispatchEvent(new window.Event("change", { bubbles: true }));
    }
    doc.querySelector("#gantt-check").click();
    expect(Number(doc.querySelector("[data-score]").textContent)).toBe(P.TASKS.length);
    expect(doc.querySelector("#gantt-fb").textContent).toContain("запас часу — 2");
    expect(doc.querySelectorAll("#gantt-grid .bar.good").length).toBe(P.TASKS.length);
  });

  it("урок 16: ланцюжок етапів, лист журі й оцінка з 12", async () => {
    const window = await loadPage(FOLDERS[16]);
    const doc = window.document;
    for (let k = 0; k < 8; k++) doc.querySelector('#chain button[data-k="' + k + '"]').click();
    expect(Number(doc.querySelector("[data-score]").textContent)).toBe(8);
    expect(doc.querySelector("#chain-fb").textContent).toContain("Шлях пройдено");
    expect(doc.querySelector("#grade12").textContent).toMatch(/^\d+$/);
    for (let c = 0; c < 5; c++) doc.querySelector('#rubric button[data-c="' + c + '"][data-v="2"]').click();
    doc.querySelector("#jury-plus").value = "Чіткий графік";
    doc.querySelector("#jury-tip").value = "Додати запас часу";
    doc.querySelector("#jury-build").click();
    expect(doc.querySelector("#jury-out").textContent).toContain("Разом: 10 / 10");
  });
});

describe("реєстрація уроків 13–16 курсу «STEM-проєкт»", () => {
  const window = new JSDOM("", { runScripts: "outside-only" }).window;
  loadScript(window, "lessons.js");
  loadScript(window, "data/teacher-plans.js");
  loadScript(window, "data/stem.js");

  for (const n of [13, 14, 15, 16]) {
    it("урок " + n + ": запис, файли на диску, тема й план на 45 хв", () => {
      const entry = window.LESSONS.find(l => l.program === "stem" && l.num === n);
      expect(entry, "запис lessons.js").toBeDefined();
      expect(entry.folder).toBe(FOLDERS[n]);
      for (const f of ["index.html", "teacher.html"]) {
        expect(fs.existsSync(path.join(ROOT, "lessons", entry.folder, f)), entry.folder + "/" + f).toBe(true);
      }
      expect(window.TOPICS.stem.find(t => t.num === n)).toBeDefined();
      const plan = window.TEACHER_PLANS["stem:" + n];
      expect(plan, "stem:" + n).toBeDefined();
      expect(plan.timeline.reduce((s, t) => s + t.min, 0)).toBe(45);
      for (const t of plan.timeline) {
        if (t.link) expect(t.link.startsWith("#"), "timeline link: " + t.link).toBe(true);
      }
      for (const r of plan.resources) {
        if (r.url && r.url.startsWith("../../")) expect(fs.existsSync(path.join(ROOT, "lessons", entry.folder, r.url)), r.url).toBe(true);
      }
      const teacher = fs.readFileSync(path.join(ROOT, "lessons", entry.folder, "teacher.html"), "utf8");
      expect(teacher).toContain('TEACHER_PLANS["stem:' + n + '"]');
    });
  }
});

describe("слайди уроків STEM 13–16", () => {
  for (const [n, folder] of Object.entries(FOLDERS)) {
    it("урок " + n + ": колода з титулом і ДЗ, навігація клавішами, посилання з уроку й плану", async () => {
      const window = await loadPage("lessons/" + folder + "/slides.html");
      const doc = window.document;
      const slides = [...doc.querySelectorAll(".deck > .slide")];
      expect(slides.length).toBeGreaterThanOrEqual(10);
      expect(slides[0].classList.contains("title")).toBe(true);
      expect(slides[slides.length - 1].textContent).toContain("Домашнє завдання");
      expect(doc.querySelectorAll(".slide.active").length).toBe(1);
      expect(slides[0].classList.contains("active")).toBe(true);
      const key = k => doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: k, bubbles: true }));
      key("ArrowRight");
      expect(window.Slides.current()).toBe(1);
      expect(doc.querySelector(".controls .count").textContent).toBe("2 / " + slides.length);
      key("End");
      expect(slides[slides.length - 1].classList.contains("active")).toBe(true);
      key("ArrowRight");
      expect(window.Slides.current()).toBe(slides.length - 1);
      key("Home");
      expect(window.Slides.current()).toBe(0);
      expect(doc.querySelector('.controls a[href="index.html"]')).not.toBeNull();

      const lesson = fs.readFileSync(path.join(ROOT, "lessons", folder, "index.html"), "utf8");
      expect(lesson).toContain('<a href="slides.html">Слайди</a>');
    });
  }

  it("картка вчителя показує кнопку «Слайди», коли в плані є slides", async () => {
    const window = await loadPage("lessons/" + FOLDERS[13] + "/teacher.html");
    const link = [...window.document.querySelectorAll(".teacher-actions a")].find(a => a.textContent === "Слайди");
    expect(link).toBeDefined();
    expect(link.getAttribute("href")).toBe("slides.html");
  });
});

describe("бібліотека кейсів STEM", () => {
  const window = new JSDOM("", { runScripts: "outside-only" }).window;
  loadScript(window, "data/stem-cases.js");
  const TAGS = window.STEM_CASE_TAGS, SHELVES = window.STEM_CASES;

  it("кожен кейс має опис, теми з довідника й https-посилання", () => {
    expect(SHELVES.length).toBeGreaterThanOrEqual(5);
    const names = new Set();
    for (const sh of SHELVES) {
      expect(sh.items.length, sh.id).toBeGreaterThan(0);
      for (const it of sh.items) {
        expect(names.has(it.name), "дубль: " + it.name).toBe(false);
        names.add(it.name);
        for (const k of ["name", "meta", "what", "lesson"]) expect(String(it[k] || "").length, it.name + "." + k).toBeGreaterThan(3);
        expect(it.tags.length, it.name).toBeGreaterThan(0);
        for (const t of it.tags) expect(TAGS[t], it.name + ": " + t).toBeDefined();
        expect(it.links.length, it.name).toBeGreaterThan(0);
        for (const [label, url] of it.links) {
          expect(label.length).toBeGreaterThan(1);
          expect(url, it.name).toMatch(/^https:\/\/[^\s]+$/);
        }
      }
    }
  });

  it("кожна тема курсу має щонайменше два кейси", () => {
    for (const t of Object.keys(TAGS)) {
      const n = SHELVES.flatMap(sh => sh.items).filter(it => it.tags.includes(t)).length;
      expect(n, t).toBeGreaterThanOrEqual(2);
    }
  });

  it("сторінка фільтрує кейси за темою й збирає аркуш розбору", async () => {
    const w = await loadPage("lessons/stem-cases/index.html");
    const doc = w.document;
    const all = doc.querySelectorAll("#shelves .case").length;
    expect(all).toBe(SHELVES.reduce((s, sh) => s + sh.items.length, 0));
    doc.querySelector('#filters button[data-tag="risks"]').click();
    const risky = doc.querySelectorAll("#shelves .case").length;
    expect(risky).toBeGreaterThan(0);
    expect(risky).toBeLessThan(all);
    expect(doc.querySelector("#count").textContent).toContain("Ризики");
    for (const a of doc.querySelectorAll("#shelves .case .links a")) {
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toContain("noopener");
    }
    const sel = doc.querySelector("#ws-case");
    sel.value = sel.options[1].value;
    doc.querySelector("#ws-problem").value = "Пластик в океані";
    doc.querySelector("#ws-build").click();
    expect(doc.querySelector("#ws-out").textContent).toContain("Пластик в океані");
    expect(doc.querySelector("#ws-fb").textContent).toContain("Не заповнено");
  });

  it("сторінку курсу й уроки 13–16 пов'язано з бібліотекою", () => {
    const pw = new JSDOM("", { runScripts: "outside-only" }).window;
    loadScript(pw, "programs.js");
    const stem = pw.PROGRAMS.find(p => p.id === "stem");
    expect(stem.extras.map(e => e.href)).toContain("lessons/stem-cases/index.html");
    for (const folder of Object.values(FOLDERS)) {
      expect(fs.readFileSync(path.join(ROOT, "lessons", folder, "index.html"), "utf8")).toMatch(/href="\.\.\/stem-cases\/index\.html\?tag=\w+">Кейси</);
    }
  });
});

describe("головна сторінка курсу", () => {
  it("показує блок «Матеріали курсу» для STEM і готові уроки ШІ 15–16", async () => {
    const w = await loadPage("index.html");
    const d = w.document;
    w.location.hash = "#stem";
    await new Promise(r => setTimeout(r, 20));
    const extra = d.querySelector('section[aria-label="Матеріали курсу"] a');
    expect(extra.getAttribute("href")).toBe("lessons/stem-cases/index.html");
    expect([...d.querySelectorAll(".topic")].map(a => a.getAttribute("href"))).toContain("lessons/16-stem-semester-review/index.html");
    w.location.hash = "#ai";
    await new Promise(r => setTimeout(r, 20));
    const hrefs = [...d.querySelectorAll(".topic")].map(a => a.getAttribute("href"));
    expect(hrefs).toEqual(expect.arrayContaining(["lessons/15-ai-audio/index.html", "lessons/16-ai-platforms-review/index.html"]));
    expect([...d.querySelectorAll('section[aria-label="Матеріали курсу"] a')].map(a => a.getAttribute("href"))).toEqual(["lessons/90-human-or-ai/index.html"]);
  });
});
