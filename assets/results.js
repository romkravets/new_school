/* Надсилання результату вчителю (у Google Форму → Google Таблицю).
   Підключення в уроці (після lesson.js):
     <script src="../../assets/results-config.js"></script>
     <script src="../../assets/results.js"></script>
   Використання:
     Results.mount("#send", {
       lesson: "Назва уроку",
       score:   function(){ return "7 / 10"; },        // необов'язково
       details: function(){ return "текст відповідей"; },
       check:   function(){ return ""; },              // повернути текст помилки, якщо ще рано надсилати
       team:    true                                   // необов'язково: поле «Інші учасники команди»
     });
   Учень бачить поля «Прізвище та ім'я», «Клас» і кнопку «Надіслати вчителю». */
(function(){
"use strict";

function esc(s){
  return String(s).replace(/[&<>"]/g, function(c){
    return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];
  });
}
function load(k){ try { return localStorage.getItem(k) || ""; } catch(e){ return ""; } }
function save(k, v){ try { localStorage.setItem(k, v); } catch(e){} }

function configured(){
  var c = window.RESULTS_FORM || {};
  return /^https:\/\/docs\.google\.com\/forms\/.+\/formResponse/.test(c.action || "") &&
    ["student","cls","lesson","score","details"].every(function(k){ return /^entry\.\d+$/.test(c[k] || ""); });
}

function defaultScore(){
  var s = document.querySelector("[data-score]"), m = document.querySelector("[data-max]");
  return s && m ? s.textContent + " / " + m.textContent : "";
}

function mount(sel, opts){
  var root = typeof sel === "string" ? document.querySelector(sel) : sel;
  var getScore = opts.score || defaultScore;
  var getDetails = opts.details || function(){ return ""; };
  var check = opts.check || function(){ return ""; };

  root.innerHTML =
    '<div class="card send-card">' +
      '<h3>Надіслати результат учителю</h3>' +
      '<div class="grid g2" style="margin-top:8px">' +
        '<div><label class="f" for="rs-name">Прізвище та ім\'я</label><input type="text" id="rs-name" autocomplete="name" placeholder="Шевченко Тарас"></div>' +
        '<div><label class="f" for="rs-cls">Клас</label><input type="text" id="rs-cls" placeholder="10-А"></div>' +
      '</div>' +
      (opts.team ? '<div style="margin-top:8px"><label class="f" for="rs-team">Інші учасники команди (якщо працювали разом)</label>' +
        '<input type="text" id="rs-team" placeholder="Іваненко Оля, Петренко Ігор"></div>' : '') +
      '<div class="row" style="margin-top:12px"><button type="button" class="btn" id="rs-send">Надіслати вчителю</button></div>' +
      '<div class="fb" id="rs-fb" role="status"></div>' +
      '<div class="receipt" id="rs-receipt" hidden></div>' +
    '</div>';

  var name = root.querySelector("#rs-name"), cls = root.querySelector("#rs-cls"), team = root.querySelector("#rs-team");
  /* Хто надсилає: «Прізвище Ім'я» або «Прізвище Ім'я; команда: …» */
  function who(){
    var t = team ? team.value.trim() : "";
    return name.value.trim() + (t ? "; команда: " + t : "");
  }
  var btn = root.querySelector("#rs-send"), fb = root.querySelector("#rs-fb"), rc = root.querySelector("#rs-receipt");
  name.value = load("rs-name"); cls.value = load("rs-cls");

  function show(kind, html){ fb.className = "fb show " + kind; fb.innerHTML = html; }

  function receipt(sent){
    var now = new Date();
    var t = now.toLocaleDateString("uk-UA") + " " + now.toLocaleTimeString("uk-UA", {hour:"2-digit", minute:"2-digit"});
    rc.hidden = false;
    rc.innerHTML =
      '<div class="receipt-head">' + (sent ? "✓ Надіслано" : "Результат") + ' · ' + esc(t) + '</div>' +
      '<div><b>' + esc(who()) + '</b>, ' + esc(cls.value.trim()) + '</div>' +
      '<div>' + esc(opts.lesson) + '</div>' +
      (getScore() ? '<div>Бал: <b>' + esc(getScore()) + '</b></div>' : '');
  }

  btn.addEventListener("click", function(){
    var n = name.value.trim(), c = cls.value.trim();
    if (n.split(/\s+/).length < 2){ show("no", "Впиши прізвище та ім'я повністю."); name.focus(); return; }
    if (!c){ show("no", "Впиши клас, наприклад 10-А."); cls.focus(); return; }
    var err = check();
    if (err){ show("no", esc(err)); return; }
    save("rs-name", n); save("rs-cls", c);

    if (!configured()){
      receipt(false);
      show("no", "Автоматичне надсилання ще не налаштоване. <b>Зроби скриншот</b> цього екрана і здай його в Classroom.");
      return;
    }
    var cfg = window.RESULTS_FORM, data = new FormData();
    data.append(cfg.student, who());
    data.append(cfg.cls, c);
    data.append(cfg.lesson, opts.lesson);
    data.append(cfg.score, getScore());
    data.append(cfg.details, String(getDetails()).slice(0, 4000));
    btn.disabled = true; btn.textContent = "Надсилаю…";
    fetch(cfg.action, {method:"POST", mode:"no-cors", body:data})
      .then(function(){
        receipt(true);
        show("ok", "Готово! Учитель отримав твій результат. Про всяк випадок зроби скриншот цього екрана.");
        btn.textContent = "Надіслано ✓";
      })
      .catch(function(){
        btn.disabled = false; btn.textContent = "Спробувати ще раз";
        receipt(false);
        show("no", "Не вдалося надіслати: перевір інтернет і натисни ще раз. Якщо не виходить — зроби скриншот і здай у Classroom.");
      });
  });
}

var css = document.createElement("style");
css.textContent =
  ".receipt{margin-top:12px;border:2px dashed var(--ink);border-radius:12px;padding:10px 12px;font-size:15px}" +
  ".receipt-head{font-weight:900;margin-bottom:4px}";
document.head.appendChild(css);

window.Results = { mount: mount, configured: configured };
})();
