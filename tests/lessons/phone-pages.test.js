import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { describe, it, expect, afterEach } from "vitest";
import { loadPage, loadScript, closePages } from "../helpers/load-script.js";

afterEach(closePages);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const PAGES = [
  { folder: "90-human-or-ai", program: "ai", lesson: "ШІ і суспільство: Людина чи ШІ?" },
  { folder: "91-virtual-garland", program: "boards", lesson: "Розумні плати: Віртуальна гірлянда" },
  { folder: "92-stem-idea", program: "stem", lesson: "STEM-проєкт: Конструктор ідеї" }
];
const score = doc => Number(doc.querySelector("[data-score]").textContent);
const max = doc => Number(doc.querySelector("[data-max]").textContent);

describe("підсумкові заняття на телефонах", () => {
  for (const p of PAGES) {
    it(p.folder + ": вкладки, бали, форма надсилання й посилання на курс", async () => {
      const window = await loadPage(p.folder);
      const doc = window.document;
      for (const b of doc.querySelectorAll("nav.tabs button[data-tab]")) {
        expect(doc.querySelector("section.panel#" + b.dataset.tab), b.dataset.tab).not.toBeNull();
      }
      expect(max(doc)).toBeGreaterThan(0);
      expect(doc.querySelector("#send #rs-send")).not.toBeNull();
      expect(doc.querySelector("a.back").getAttribute("href")).toBe("../../index.html#" + p.program);
      expect(window.Results.configured()).toBe(true);
    });
  }

  it("90: класика, сучасні тексти й кіберпастка — разом 30 балів", async () => {
    const window = await loadPage("90-human-or-ai");
    const doc = window.document;
    const tabs = [...doc.querySelectorAll("nav.tabs button[data-tab]")].map(b => b.dataset.tab);
    expect(tabs).toEqual(["start", "game-tab", "signs", "check-tab", "cases-tab", "cyber-tab", "final"]);
    expect(max(doc)).toBe(30);
    expect(doc.querySelector("#check .progress").textContent).toBe("Питання 1 з 6");
    expect(doc.querySelector("#cyber .progress").textContent).toBe("Питання 1 з 6");
    // повідомлення-пастка показане як повідомлення, а питання має 3 варіанти
    expect(doc.querySelector("#cyber .code").hidden).toBe(false);
    expect(doc.querySelectorAll("#cyber .opt").length).toBe(3);
    // правильна відповідь у сучасному раунді — текст зі стилем ШІ
    const right = [...doc.querySelectorAll("#check .opt")].find(o => {
      o.click(); return o.classList.contains("right");
    });
    expect(right).toBeTruthy();
  });

  it("Lesson.custom додає бали до загального рахунку", async () => {
    const window = await loadPage("92-stem-idea");
    const doc = window.document;
    const before = max(doc);
    const ex = window.Lesson.custom(4);
    expect(max(doc)).toBe(before + 4);
    ex.set(3);
    expect(score(doc)).toBe(3);
  });

  it("надсилання: перевіряє ім'я, клас і умови уроку, потім шле всі поля у форму", async () => {
    const window = await loadPage("90-human-or-ai");
    const doc = window.document;
    const sent = [];
    window.fetch = (url, opts) => { sent.push({ url, opts }); return Promise.resolve({}); };
    const fb = doc.querySelector("#rs-fb");
    doc.querySelector("#rs-name").value = "Тарас";
    doc.querySelector("#rs-send").click();
    expect(fb.textContent).toContain("прізвище та ім'я");
    doc.querySelector("#rs-name").value = "Шевченко Тарас";
    doc.querySelector("#rs-send").click();
    expect(fb.textContent).toContain("клас");
    doc.querySelector("#rs-cls").value = "10-А";
    doc.querySelector("#rs-send").click();
    expect(fb.textContent).toContain("рефлексії");
    expect(sent.length).toBe(0);
    doc.querySelector("#r1").value = "Загальні слова без деталей";
    doc.querySelector("#r2").value = "Коли читаю новини в соцмережах";
    doc.querySelector("#rs-send").click();
    await new Promise(r => setTimeout(r, 0));
    expect(sent.length).toBe(1);
    const cfg = window.RESULTS_FORM;
    expect(sent[0].url).toBe(cfg.action);
    expect(sent[0].opts.mode).toBe("no-cors");
    const data = sent[0].opts.body;
    expect(data.get(cfg.student)).toBe("Шевченко Тарас");
    expect(data.get(cfg.cls)).toBe("10-А");
    expect(data.get(cfg.lesson)).toBe(PAGES[0].lesson);
    expect(data.get(cfg.score)).toBe("0 / " + max(doc));
    expect(data.get(cfg.details)).toContain("Загальні слова");
    expect(doc.querySelector("#rs-receipt").textContent).toContain("✓ Надіслано");
  });

  it("92: приклад картки на старті й повна картка лише натисканнями", async () => {
    const window = await loadPage("92-stem-idea");
    const doc = window.document;
    const click = sel => doc.querySelector(sel).click();
    const pressed = sel => [...doc.querySelectorAll(sel)];
    expect(doc.querySelector("#start .pcard").textContent).toContain("Гіпотеза");
    expect(max(doc)).toBe(13);
    // сфера → готова ідея заповнює назву, проблему, мету й гіпотезу
    click('#sphere button[data-v="Школа"]');
    expect(doc.querySelectorAll("#ideas button").length).toBe(3);
    click("#ideas button");
    expect(doc.querySelector("#title").value).not.toBe("");
    expect(doc.querySelector("#problem").value.length).toBeGreaterThan(20);
    expect(doc.querySelector("#g-what").value).not.toBe("");
    expect(doc.querySelector("#h-if").value).not.toBe("");
    click("#evidence button");
    click("#when button");
    pressed("#bank button").slice(0, 3).forEach(b => b.click());
    expect(doc.querySelectorAll("#task-list li").length).toBe(3);
    click("#htest button");
    click('#steam [data-l="S"] button');
    click('#steam [data-l="T"] button');
    expect(score(doc)).toBe(5);
    click("#res button");
    expect(doc.querySelector("#pcard").textContent).not.toContain("ще не заповнено");
    // повторне натискання прибирає завдання
    doc.querySelector("#bank button").click();
    expect(doc.querySelectorAll("#task-list li").length).toBe(2);
  });

  it("92: учасники команди потрапляють у поле «Учень»", async () => {
    const window = await loadPage("92-stem-idea");
    const doc = window.document;
    const sent = [];
    window.fetch = (url, opts) => { sent.push(opts.body); return Promise.resolve({}); };
    doc.querySelector("#title").value = "Розумна теплиця";
    doc.querySelector("#g-what").value = "Створити автополив";
    doc.querySelector("#h-if").value = "поливати за датчиком";
    doc.querySelector("#rs-name").value = "Шевченко Тарас";
    doc.querySelector("#rs-cls").value = "10-А";
    doc.querySelector("#rs-team").value = "Іваненко Оля, Петренко Ігор";
    doc.querySelector("#rs-send").click();
    await new Promise(r => setTimeout(r, 0));
    expect(sent.length).toBe(1);
    expect(sent[0].get(window.RESULTS_FORM.student)).toBe("Шевченко Тарас; команда: Іваненко Оля, Петренко Ігор");
    expect(doc.querySelector("#rs-receipt").textContent).toContain("Іваненко Оля");
  });

  it("без поля команди в інших уроках", async () => {
    const window = await loadPage("90-human-or-ai");
    expect(window.document.querySelector("#rs-team")).toBeNull();
  });

  it("без налаштованої форми просить зробити скриншот і нічого не надсилає", async () => {
    const window = await loadPage("92-stem-idea");
    const doc = window.document;
    window.RESULTS_FORM = { action: "" };
    let called = false;
    window.fetch = () => { called = true; return Promise.resolve({}); };
    doc.querySelector("#title").value = "Розумна теплиця";
    doc.querySelector("#g-what").value = "Створити автополив";
    doc.querySelector("#h-if").value = "поливати за датчиком";
    doc.querySelector("#rs-name").value = "Українка Леся";
    doc.querySelector("#rs-cls").value = "10-Б";
    doc.querySelector("#rs-send").click();
    expect(called).toBe(false);
    expect(doc.querySelector("#rs-fb").textContent).toContain("скриншот");
  });

  it("гірлянда: рівень 1 зараховується за правильний зворотний цикл", async () => {
    const window = await loadPage("91-virtual-garland");
    const doc = window.document;
    const card = doc.querySelector('.level[data-level="0"]');
    const ta = card.querySelector(".ed");
    card.querySelector(".chk").click();
    expect(card.querySelector(".fb").textContent).toContain("3, 4, 5, 6, 7");
    ta.value = ta.value.replace("for (int i = 3; i <= 7; i++) {\n    digitalWrite", "for (int i = 7; i >= 3; i--) {\n    digitalWrite");
    card.querySelector(".chk").click();
    expect(card.querySelector(".fb").textContent).toContain("Зараховано");
    expect(card.querySelector(".badge").textContent).toBe("пройдено ✓");
    expect(score(doc)).toBe(1);
    card.querySelector(".stop").click();
  });
});

describe("симулятор Arduino", () => {
  const window = new JSDOM("<!doctype html><html><head></head><body></body></html>", { runScripts: "outside-only" }).window;
  loadScript(window, "assets/arduino-sim.js");
  const Sim = window.ArduinoSim;
  const SETUP = "void setup() {\n  for (int i = 3; i <= 7; i++) {\n    pinMode(i, OUTPUT);\n  }\n}\n";

  it("знаходить пропущену крапку з комою з номером рядка", () => {
    expect(() => Sim.compile("void setup() {\n  pinMode(3, OUTPUT)\n}\nvoid loop() {}")).toThrow(/Рядок 2.*крапку з комою/);
  });

  it("сухий прогін дає послідовність станів і попереджає про пін без pinMode", () => {
    const res = Sim.dry(Sim.compile(SETUP + "void loop() {\n  for (int i = 7; i >= 3; i--) {\n    digitalWrite(i, HIGH);\n    delay(200);\n    digitalWrite(i, LOW);\n  }\n}"), [3, 4, 5, 6, 7]);
    expect(res.error).toBeNull();
    expect(res.totalMs).toBe(1000);
    expect(res.snaps.map(s => s.lv.indexOf(1))).toEqual([4, 3, 2, 1, 0]);
    const dim = Sim.dry(Sim.compile("void setup() {}\nvoid loop() {\n  digitalWrite(3, HIGH);\n  delay(100);\n}"), [3]);
    expect(dim.warns.join(" ")).toContain("тьмяно");
  });

  it("зупиняє нескінченний цикл без delay", () => {
    const res = Sim.dry(Sim.compile("void setup() {}\nvoid loop() {\n  while (1) { digitalWrite(3, HIGH); }\n}"), [3]);
    expect(res.error).toContain("нескінченний цикл");
  });
});

describe("реєстрація й сторінка з QR-кодами", () => {
  const window = new JSDOM("", { runScripts: "outside-only" }).window;
  loadScript(window, "lessons.js");
  loadScript(window, "programs.js");

  it("уроки 90–92 зареєстровано й показано на сторінках курсів", () => {
    for (const p of PAGES) {
      const entry = window.LESSONS.find(l => l.folder === p.folder);
      expect(entry.program).toBe(p.program);
      expect(fs.existsSync(path.join(ROOT, "lessons", p.folder, "index.html"))).toBe(true);
      const prog = window.PROGRAMS.find(x => x.id === p.program);
      expect(prog.extras.map(e => e.href)).toContain("lessons/" + p.folder + "/index.html");
    }
  });

  it("pidsumok.html має картку з посиланням на кожен урок, навіть без QR-бібліотеки", async () => {
    const w = await loadPage("pidsumok.html");
    const doc = w.document;
    const links = [...doc.querySelectorAll("#list .link")].map(e => e.textContent);
    expect(links.length).toBe(3);
    for (const p of PAGES) expect(links.some(l => l.endsWith("lessons/" + p.folder + "/"))).toBe(true);
    expect(doc.querySelector("#qr0").textContent).toContain("QR-код не завантажився");
    expect(fs.readFileSync(path.join(ROOT, "index.html"), "utf8")).toContain('href="pidsumok.html"');
  });
});
