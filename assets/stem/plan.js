/* Модуль plan (STEM-проєкт, уроки 13–16): ризики, кошторис, графік Ганта й підсумкова оцінка.
   Підключення:  <script src="../../assets/stem/plan.js"></script>
   Наскрізний приклад — шкільний проєкт «Розумна теплиця»: датчик вологості ґрунту вмикає помпу поливу. */
(function(){
"use strict";

/* ---------- Ризики (урок 13) ----------
   Ймовірність і вплив — від 1 до 3. Рівень = ймовірність × вплив:
   1–2 низький, 3–4 середній, 6–9 високий. */
var PROBABILITY = ["малоймовірно", "можливо", "майже напевно"];
var IMPACT = ["дрібна незручність", "затримка на тиждень", "проєкт зупиниться"];
var STRATEGIES = ["Уникнути", "Зменшити", "Передати", "Прийняти"];

function riskLevel(p, i){
  p = Number(p); i = Number(i);
  if (!(p >= 1 && p <= 3 && i >= 1 && i <= 3)) return null;
  var score = p * i;
  var level = score >= 6 ? "high" : score >= 3 ? "medium" : "low";
  return { score: score, level: level, label: { low: "низький", medium: "середній", high: "високий" }[level] };
}

var RISKS = [
  { id: "box", text: "Каркас теплиці зробили з картонної коробки. Під час поливу вода майже напевно потрапить на картон, і без каркаса проєкт зупиниться.",
    p: 3, i: 3, strategy: 0,
    why: "Подію легко прибрати зовсім: обрати вологостійкий матеріал (пластиковий ящик, рейки з плівкою). Коли причину можна усунути, ризик уникають." },
  { id: "holiday", text: "Тест поливу триває тиждень і припадає на канікули. Ємність з водою майже напевно ніхто не доллє, і тест доведеться повторювати — затримка на тиждень.",
    p: 3, i: 2, strategy: 0,
    why: "Ризик уникають, змінивши план: тест переносять на навчальні тижні, коли команда поруч." },
  { id: "sensor", text: "Дешевий датчик вологості можливо показуватиме не ті значення. Тоді вимірювання доведеться переробити — затримка на тиждень.",
    p: 2, i: 2, strategy: 1,
    why: "Датчик потрібен, тож ризик не прибрати. Його зменшують: калібрують датчик за ручним вимірюванням сухого й мокрого ґрунту." },
  { id: "spill", text: "Вода з ємності малоймовірно, але може пролитися на плату. Тоді проєкт зупиниться, поки не знайдуть нову плату.",
    p: 1, i: 3, strategy: 1,
    why: "Шанс невеликий, а наслідок тяжкий. Його зменшують: плату ставлять у закритий корпус вище рівня води." },
  { id: "pump", text: "Помпа з інтернет-магазину можливо виявиться з браком. Поки чекаєте заміну — затримка на тиждень.",
    p: 2, i: 2, strategy: 2,
    why: "Ризик передають іншій стороні: купують у магазині з гарантією та швидким обміном. Відповідальність за брак бере продавець." },
  { id: "ill", text: "Хтось із команди можливо захворіє. У кожної ролі є дублер, тож це лише дрібна незручність.",
    p: 2, i: 1, strategy: 3,
    why: "Ризик низький, а дублер уже є. Такий ризик приймають: записують у реєстр і не витрачають на нього додаткових ресурсів." },
  { id: "film", text: "Харчова плівка на каркасі майже напевно трохи помутніє за місяць. Рослинам це майже не заважає — дрібна незручність.",
    p: 3, i: 1, strategy: 3,
    why: "Подія майже неминуча, але на результат не впливає. Боротися з нею дорожче, ніж прийняти, тому ризик приймають." }
];

/* ---------- Кошторис (урок 14) ---------- */
function budget(rows, reservePct){
  var subtotal = 0;
  (rows || []).forEach(function(r){
    var q = Number(r.qty), pr = Number(r.price);
    if (q > 0 && pr >= 0) subtotal += q * pr;
  });
  subtotal = Math.round(subtotal * 100) / 100;
  var pct = Number(reservePct) || 0;
  var reserve = Math.round(subtotal * pct) / 100;
  return { subtotal: subtotal, reserve: reserve, total: Math.round((subtotal + reserve) * 100) / 100 };
}

var BUDGET_LIMIT = 800;
var BUDGET_RESERVE = 10;
var BUDGET_NEEDS = [
  { id: "mcu", need: "Мікроконтролер", options: [
    { label: "Нова Arduino UNO", price: 450, ok: true, note: "Підходить, але це найдорожча позиція. Чи немає плати в школі?" },
    { label: "Плата зі шкільного набору «Розумні плати» (позичити)", price: 0, ok: true, note: "Позичене обладнання — теж ресурс. Домовтеся з учителем і запишіть у кошторис із ціною 0." }
  ]},
  { id: "sensor", need: "Датчик вологості ґрунту", options: [
    { label: "Ємнісний датчик", price: 95, ok: true, note: "Не має відкритих металевих контактів, тож довго працює у вологому ґрунті." },
    { label: "Резистивний датчик із двома металевими щупами", price: 30, ok: false, note: "Дешевий, але щупи окиснюються у вологому ґрунті за кілька тижнів. Для тесту на весь сезон не годиться." }
  ]},
  { id: "pump", need: "Помпа з трубкою", options: [
    { label: "Помпа 5 В і трубка 1 м", price: 160, ok: true, note: "Без помпи немає автоматичного поливу, а саме він і є метою проєкту." },
    { label: "Без помпи: поливати вручну за сигналом датчика", price: 0, ok: false, note: "Тоді проєкт перестає бути автоматичною системою поливу. Економія ціною мети — погана економія." }
  ]},
  { id: "relay", need: "Керування помпою", options: [
    { label: "Модуль реле 5 В", price: 55, ok: true, note: "Реле вмикає помпу від окремого живлення, а пін плати лише подає сигнал." },
    { label: "Під'єднати помпу прямо до піна плати", price: 0, ok: false, note: "Пін безпечно дає приблизно 20 мА, а помпа бере в десятки разів більше. Так можна спалити плату." }
  ]},
  { id: "tank", need: "Ємність для води", options: [
    { label: "Нова пластикова ємність 5 л", price: 120, ok: true, note: "Підходить, але можна знайти безкоштовну заміну." },
    { label: "Вимита п'ятилітрова пляшка (повторне використання)", price: 0, ok: true, note: "Повторне використання заощаджує гроші й відповідає цілям сталого розвитку." }
  ]},
  { id: "power", need: "Живлення", options: [
    { label: "Мережевий блок живлення 5 В 2 А", price: 150, ok: true, note: "Стабільне живлення на весь тест." },
    { label: "Чотири батарейки АА", price: 80, ok: false, note: "Помпа розрядить їх за кілька днів, і тест зупиниться. Дешевше на старті — дорожче за місяць." }
  ]},
  { id: "frame", need: "Каркас теплиці", options: [
    { label: "Готова міні-теплиця з магазину", price: 650, ok: true, note: "Зручно, але це майже весь бюджет." },
    { label: "Рейки й плівка (зібрати самим)", price: 210, ok: true, note: "Дешевше й дає попрацювати руками — це теж частина STEM-проєкту." },
    { label: "Пластиковий ящик з-під овочів і харчова плівка", price: 40, ok: true, note: "Найдешевше рішення, яке не розмокне від води." }
  ]},
  { id: "wires", need: "Дроти й макетна плата", options: [
    { label: "Новий набір дротів і макетна плата", price: 60, ok: true, note: "Підходить." },
    { label: "Зі шкільного набору (позичити)", price: 0, ok: true, note: "Позичене теж записують у кошторис із джерелом «школа»." }
  ]}
];

/* Перевіряє вибір у кошторисі: choice — { id потреби: номер варіанта }. */
function checkBudget(choice){
  var rows = [], chosen = 0, okCount = 0, bad = [];
  BUDGET_NEEDS.forEach(function(n){
    var k = choice ? choice[n.id] : undefined;
    if (k === undefined || k === null || k === "" || !n.options[k]) return;
    var o = n.options[k];
    chosen++;
    if (o.ok) okCount++; else bad.push(n.id);
    rows.push({ qty: 1, price: o.price });
  });
  var b = budget(rows, BUDGET_RESERVE);
  var complete = chosen === BUDGET_NEEDS.length;
  return {
    subtotal: b.subtotal, reserve: b.reserve, total: b.total,
    chosen: chosen, okCount: okCount, bad: bad, complete: complete,
    fits: b.total <= BUDGET_LIMIT,
    solved: complete && bad.length === 0 && b.total <= BUDGET_LIMIT
  };
}

/* ---------- Графік Ганта (урок 15) ---------- */
var WEEKS = 8;
var TASKS = [
  { id: "study", short: "дослідження", name: "Дослідити, яка вологість ґрунту потрібна рослині", dur: 2, deps: [], role: "Дослідник" },
  { id: "buy", short: "компоненти", name: "Зібрати компоненти за кошторисом", dur: 1, deps: [], role: "Координатор" },
  { id: "frame", short: "каркас", name: "Зібрати каркас теплиці", dur: 2, deps: ["buy"], role: "Інженер-конструктор" },
  { id: "code", short: "скетч", name: "Зібрати схему й написати скетч поливу", dur: 2, deps: ["buy"], role: "Програміст" },
  { id: "test", short: "тестування", name: "Тиждень тестування поливу", dur: 1, deps: ["frame", "code"], role: "Уся команда" },
  { id: "data", short: "аналіз", name: "Обробити результати й порівняти з гіпотезою", dur: 1, deps: ["study", "test"], role: "Аналітик" },
  { id: "pitch", short: "презентація", name: "Підготувати презентацію", dur: 1, deps: ["data"], role: "Комунікатор" }
];

/* starts — { id: тиждень початку (1..weeks) }. Повертає стан кожної задачі. */
function checkSchedule(tasks, starts, weeks){
  weeks = weeks || WEEKS;
  var byId = {};
  tasks.forEach(function(t){ byId[t.id] = t; });
  function end(id){ var s = Number(starts && starts[id]); return s ? s + byId[id].dur - 1 : null; }
  var result = tasks.map(function(t){
    var s = Number(starts && starts[t.id]);
    if (!s) return { id: t.id, ok: false, reason: "empty" };
    var e = s + t.dur - 1;
    if (e > weeks) return { id: t.id, ok: false, reason: "late", end: e };
    var blocker = null;
    t.deps.forEach(function(d){
      var de = end(d);
      if (blocker) return;
      if (de === null || s <= de) blocker = d;
    });
    if (blocker) return { id: t.id, ok: false, reason: "dep", dep: blocker, end: e };
    return { id: t.id, ok: true, end: e };
  });
  var okCount = result.filter(function(r){ return r.ok; }).length;
  var finish = 0;
  result.forEach(function(r){ if (r.end && r.end > finish) finish = r.end; });
  return { tasks: result, okCount: okCount, solved: okCount === tasks.length, finish: finish, slack: weeks - finish };
}

/* Найкоротший можливий термін — довжина критичного шляху. */
function earliestFinish(tasks){
  var memo = {}, byId = {};
  tasks.forEach(function(t){ byId[t.id] = t; });
  function ef(id){
    if (memo[id] !== undefined) return memo[id];
    var t = byId[id], start = 1;
    t.deps.forEach(function(d){ start = Math.max(start, ef(d) + 1); });
    return (memo[id] = start + t.dur - 1);
  }
  return tasks.reduce(function(m, t){ return Math.max(m, ef(t.id)); }, 0);
}

/* ---------- Підсумок (урок 16) ---------- */
function grade12(score, max){
  if (!(max > 0)) return 1;
  var g = Math.round(Math.max(0, Math.min(score, max)) / max * 12);
  return Math.max(1, g);
}
function gradeLevel(g){
  return g >= 10 ? "високий" : g >= 7 ? "достатній" : g >= 4 ? "середній" : "початковий";
}

window.Stem = window.Stem || {};
window.Stem.plan = {
  PROBABILITY: PROBABILITY, IMPACT: IMPACT, STRATEGIES: STRATEGIES, RISKS: RISKS, riskLevel: riskLevel,
  budget: budget, BUDGET_LIMIT: BUDGET_LIMIT, BUDGET_RESERVE: BUDGET_RESERVE, BUDGET_NEEDS: BUDGET_NEEDS, checkBudget: checkBudget,
  WEEKS: WEEKS, TASKS: TASKS, checkSchedule: checkSchedule, earliestFinish: earliestFinish,
  grade12: grade12, gradeLevel: gradeLevel
};
})();
