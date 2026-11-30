import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { describe, it, expect, afterEach } from "vitest";
import { loadPage, loadScript, closePages } from "../helpers/load-script.js";

afterEach(closePages);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const FOLDERS = { 15: "15-ai-audio", 16: "16-ai-platforms-review" };
const score = doc => Number(doc.querySelector("[data-score]").textContent);

describe("уроки ШІ 15–16", () => {
  for (const [n, folder] of Object.entries(FOLDERS)) {
    it("урок " + n + ": вкладки мають панелі, є бали, слайди й план учителя", async () => {
      const window = await loadPage(folder);
      const doc = window.document;
      const tabs = [...doc.querySelectorAll("nav.tabs button[data-tab]")];
      expect(tabs.length).toBeGreaterThanOrEqual(5);
      for (const b of tabs) expect(doc.querySelector("section.panel#" + b.dataset.tab), b.dataset.tab).not.toBeNull();
      expect(Number(doc.querySelector("[data-max]").textContent)).toBeGreaterThanOrEqual(15);
      const hrefs = [...doc.querySelectorAll("footer a")].map(a => a.getAttribute("href"));
      expect(hrefs).toEqual(expect.arrayContaining(["teacher.html", "slides.html"]));
      expect(doc.querySelector("a.back").getAttribute("href")).toBe("../../index.html#ai");
    });
  }

  it("урок 15: генератор хвиль приймає замовлення лише за точних частоти й амплітуди", async () => {
    const window = await loadPage(FOLDERS[15]);
    const doc = window.document;
    const set = (id, v) => { const e = doc.querySelector("#" + id); e.value = String(v); e.dispatchEvent(new window.Event("input", { bubbles: true })); };
    expect(doc.querySelectorAll("#scope path").length).toBe(2);
    set("freq", 880); set("amp", 0.5);
    doc.querySelector("#lab-check").click();
    expect(score(doc)).toBe(0);
    expect(doc.querySelector("#lab-fb").textContent).toContain("зменш частоту");
    set("freq", 440);
    doc.querySelector("#lab-check").click();
    expect(score(doc)).toBe(1);
    set("freq", 880);
    doc.querySelector("#lab-check").click();
    set("freq", 220); set("amp", 1);
    doc.querySelector("#lab-check").click();
    expect(score(doc)).toBe(3);
    expect(doc.querySelector("#lab-check").disabled).toBe(true);
    expect(doc.querySelector("#scope").querySelectorAll("path").length).toBe(1);
  });

  it("урок 15: без синтезу мовлення сторінка пояснює, що він недоступний", async () => {
    const window = await loadPage(FOLDERS[15]);
    expect(window.document.querySelector("#tts-note").textContent).toContain("не підтримує");
  });

  it("урок 15: конструктор збирає промпт і перемикає режим", async () => {
    const window = await loadPage(FOLDERS[15]);
    const doc = window.document;
    doc.querySelector("#b-genre").value = "Акустичний";
    doc.querySelector("#build").click();
    expect(doc.querySelector("#builder-out").textContent).toContain("Жанр і стиль: Акустичний");
    expect(doc.querySelector("#builder-fb").textContent).toContain("Варто дописати");
    doc.querySelector('[data-mode="voice"]').click();
    expect(doc.querySelector("#b-pauses")).not.toBeNull();
    expect(doc.querySelector("#b-genre")).toBeNull();
  });

  it("урок 16: конвеєр зараховує кроки з першої спроби, оцінка з 12 оновлюється", async () => {
    const window = await loadPage(FOLDERS[16]);
    const doc = window.document;
    doc.querySelector('#chain button[data-k="2"]').click();
    expect(doc.querySelector("#chain-fb").textContent).toContain("Ще зарано");
    for (let k = 0; k < 7; k++) doc.querySelector('#chain button[data-k="' + k + '"]').click();
    expect(score(doc)).toBe(6);
    expect(doc.querySelector("#chain-fb").textContent).toContain("Кампанію запущено");
    await new Promise(r => setTimeout(r, 0));
    const max = Number(doc.querySelector("[data-max]").textContent);
    expect(doc.querySelector("#grade12").textContent).toBe(String(Math.max(1, Math.round(6 / max * 12))));
    expect(doc.querySelector("#rep-out").textContent).toContain("Бали інтерактиву: 6 / " + max);
  });

  for (const [n, folder] of Object.entries(FOLDERS)) {
    it("урок " + n + ": слайди гортаються, остання сторінка — ДЗ", async () => {
      const window = await loadPage("lessons/" + folder + "/slides.html");
      const doc = window.document;
      const slides = [...doc.querySelectorAll(".deck > .slide")];
      expect(slides.length).toBeGreaterThanOrEqual(10);
      expect(slides.at(-1).textContent).toContain("Домашнє завдання");
      doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "End", bubbles: true }));
      expect(window.Slides.current()).toBe(slides.length - 1);
    });
  }
});

describe("реєстрація уроків ШІ 15–16", () => {
  const window = new JSDOM("", { runScripts: "outside-only" }).window;
  loadScript(window, "lessons.js");
  loadScript(window, "data/teacher-plans.js");
  for (const n of [15, 16]) {
    it("урок " + n + ": запис, файли, план на 45 хв зі слайдами", () => {
      const entry = window.LESSONS.find(l => l.program === "ai" && l.num === n);
      expect(entry.folder).toBe(FOLDERS[n]);
      for (const f of ["index.html", "teacher.html", "slides.html"]) {
        expect(fs.existsSync(path.join(ROOT, "lessons", entry.folder, f)), f).toBe(true);
      }
      const plan = window.TEACHER_PLANS["ai:" + n];
      expect(plan.slides).toBe("slides.html");
      expect(plan.timeline.reduce((s, t) => s + t.min, 0)).toBe(45);
      expect(fs.readFileSync(path.join(ROOT, "lessons", entry.folder, "teacher.html"), "utf8")).toContain('TEACHER_PLANS["ai:' + n + '"]');
    });
  }
});
