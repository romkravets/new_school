/* Простий симулятор Arduino для уроків «Розумні плати».
   Розуміє підмножину мови Arduino (C++):
     void setup() { … }   void loop() { … }
     int/byte/long/const змінні, масиви int leds[] = {3,4,5};
     for, while, if/else, + - * / %, порівняння, && || !
     pinMode, digitalWrite, analogWrite, delay
   Підключення:  <script src="../../assets/arduino-sim.js"></script>
   Використання:
     var board = ArduinoSim.board("#el", [3,4,5,6,7]);
     var prog  = ArduinoSim.compile(code);           // кидає помилку з номером рядка
     var run   = ArduinoSim.run(prog, board, onError); run.stop();
     var res   = ArduinoSim.dry(prog, [3,4,5,6,7]);   // setup + один loop без анімації */
(function(){
"use strict";

function SimError(line, msg){ this.line = line; this.message = (line ? "Рядок " + line + ": " : "") + msg; }

/* ---------- Лексер ---------- */
var OPS = ["<=",">=","==","!=","++","--","+=","-=","*=","/=","&&","||","(",")","{","}","[","]",";",",","=","<",">","+","-","*","/","%","!","."];
function lex(src){
  var t = [], i = 0, line = 1, n = src.length;
  while (i < n){
    var c = src[i];
    if (c === "\n"){ line++; i++; continue; }
    if (/\s/.test(c)){ i++; continue; }
    if (c === "/" && src[i+1] === "/"){ while (i < n && src[i] !== "\n") i++; continue; }
    if (c === "/" && src[i+1] === "*"){
      i += 2;
      while (i < n && !(src[i] === "*" && src[i+1] === "/")){ if (src[i] === "\n") line++; i++; }
      i += 2; continue;
    }
    if (c === "#"){ while (i < n && src[i] !== "\n") i++; continue; }
    if (/[0-9]/.test(c)){
      var s = i; while (i < n && /[0-9]/.test(src[i])) i++;
      if (/[A-Za-z_]/.test(src[i] || "")){ var s2 = i; while (i < n && /[A-Za-z_]/.test(src[i])) i++;
        if (!/^(L|UL|u|U|l)$/.test(src.slice(s2, i))) throw new SimError(line, "незрозуміле число «" + src.slice(s, i) + "»"); }
      t.push({k:"num", v:parseInt(src.slice(s, i), 10), line:line}); continue;
    }
    if (/[A-Za-z_]/.test(c)){
      var s3 = i; while (i < n && /[A-Za-z0-9_]/.test(src[i])) i++;
      t.push({k:"id", v:src.slice(s3, i), line:line}); continue;
    }
    var op = null;
    for (var j = 0; j < OPS.length; j++){ if (src.substr(i, OPS[j].length) === OPS[j]){ op = OPS[j]; break; } }
    if (!op){
      var hint = /[“”«»]/.test(c) ? " (лапки тут не потрібні)" : /[а-яіїєґА-ЯІЇЄҐ]/.test(c) ? " — схоже, увімкнена українська розкладка" : "";
      throw new SimError(line, "незрозумілий символ «" + c + "»" + hint);
    }
    t.push({k:"op", v:op, line:line}); i += op.length;
  }
  t.push({k:"eof", v:"", line:line});
  return t;
}

/* ---------- Парсер ---------- */
var TYPES = {"int":1,"byte":1,"long":1,"const":1,"unsigned":1,"bool":1,"boolean":1,"short":1,"uint8_t":1};
function parse(src){
  var T = lex(src), p = 0;
  function peek(o){ return T[p + (o || 0)]; }
  function is(v){ return T[p].v === v && T[p].k !== "num"; }
  function eat(v){
    if (!is(v)){
      var got = T[p].k === "eof" ? "кінець програми" : "«" + T[p].v + "»";
      var line = T[p].line;
      if (v === ";" && p > 0) line = T[p-1].line;
      throw new SimError(line, "очікувалось «" + v + "», а знайдено " + got + (v === ";" ? " (може, пропущено крапку з комою?)" : ""));
    }
    return T[p++];
  }
  function ident(){
    if (T[p].k !== "id") throw new SimError(T[p].line, "очікувалась назва, а знайдено «" + T[p].v + "»");
    return T[p++];
  }

  function program(){
    var funcs = {}, globals = [];
    while (peek().k !== "eof"){
      if (is("void")){
        p++; var name = ident(); eat("("); eat(")");
        funcs[name.v] = block();
      } else if (TYPES[peek().v]){
        globals.push(decl(true));
      } else throw new SimError(peek().line, "тут очікувалось «void setup()», «void loop()» або оголошення змінної");
    }
    if (!funcs.setup) throw new SimError(0, "немає функції void setup()");
    if (!funcs.loop) throw new SimError(0, "немає функції void loop()");
    return {funcs:funcs, globals:globals};
  }
  function block(){
    var l = eat("{").line, body = [];
    while (!is("}")){
      if (peek().k === "eof") throw new SimError(l, "фігурна дужка «{» не закрита");
      body.push(stmt());
    }
    eat("}");
    return {t:"block", body:body};
  }
  function decl(semi){
    var line = peek().line;
    while (TYPES[peek().v]) p++;
    var items = [];
    do {
      var name = ident(), init = null, arr = false;
      if (is("[")){
        p++; arr = true; if (!is("]")) expr(); eat("]"); eat("="); eat("{");
        var els = [];
        if (!is("}")) { els.push(expr()); while (is(",")){ p++; els.push(expr()); } }
        eat("}"); init = {t:"arr", els:els};
      } else if (is("=")){ p++; init = expr(); }
      items.push({name:name.v, init:init, arr:arr});
    } while (is(",") && ++p);
    if (semi) eat(";");
    return {t:"decl", items:items, line:line};
  }
  function simple(){
    var line = peek().line;
    if (TYPES[peek().v]) return decl(false);
    if (is("++") || is("--")){ var op = T[p++].v, n0 = ident(); return {t:"assign", name:n0.v, op:op === "++" ? "+=" : "-=", val:{t:"num", v:1}, line:line}; }
    var name = ident();
    if (is("(")){
      p++; var args = [];
      if (!is(")")){ args.push(expr()); while (is(",")){ p++; args.push(expr()); } }
      eat(")");
      return {t:"call", name:name.v, args:args, line:line};
    }
    if (is(".")){ // Serial.begin(…) тощо — пропускаємо
      p++; ident(); eat("("); var depth = 1;
      while (depth > 0){ if (peek().k === "eof") throw new SimError(line, "не закрита дужка"); if (is("(")) depth++; if (is(")")) depth--; p++; }
      return {t:"nop", line:line};
    }
    if (is("[")){ p++; var ix = expr(); eat("]"); var op2 = T[p].v;
      if (["=","+=","-=","*=","/="].indexOf(op2) < 0) throw new SimError(line, "очікувалось «=» після " + name.v + "[…]");
      p++; return {t:"aset", name:name.v, idx:ix, op:op2, val:expr(), line:line}; }
    if (is("++") || is("--")){ var o = T[p++].v; return {t:"assign", name:name.v, op:o === "++" ? "+=" : "-=", val:{t:"num", v:1}, line:line}; }
    if (["=","+=","-=","*=","/="].indexOf(peek().v) >= 0){ var op3 = T[p++].v; return {t:"assign", name:name.v, op:op3, val:expr(), line:line}; }
    throw new SimError(line, "незрозуміло, що робити з «" + name.v + "»");
  }
  function stmt(){
    var line = peek().line;
    if (is("{")) return block();
    if (is(";")){ p++; return {t:"nop"}; }
    if (is("for")){
      p++; eat("(");
      var init = is(";") ? null : simple(); eat(";");
      var cond = is(";") ? null : expr(); eat(";");
      var upd = is(")") ? null : simple(); eat(")");
      return {t:"for", init:init, cond:cond, upd:upd, body:stmt(), line:line};
    }
    if (is("while")){ p++; eat("("); var c = expr(); eat(")"); return {t:"while", cond:c, body:stmt(), line:line}; }
    if (is("if")){
      p++; eat("("); var c2 = expr(); eat(")"); var th = stmt(), el = null;
      if (is("else")){ p++; el = stmt(); }
      return {t:"if", cond:c2, then:th, els:el, line:line};
    }
    var s = simple(); eat(";"); return s;
  }
  var BIN = [["||"],["&&"],["==","!="],["<","<=",">",">="],["+","-"],["*","/","%"]];
  function expr(lv){
    lv = lv || 0;
    if (lv >= BIN.length) return unary();
    var l = expr(lv + 1);
    while (BIN[lv].indexOf(peek().v) >= 0 && peek().k === "op"){ var op = T[p++].v; l = {t:"bin", op:op, l:l, r:expr(lv + 1)}; }
    return l;
  }
  function unary(){
    if (is("-")){ p++; return {t:"neg", e:unary()}; }
    if (is("!")){ p++; return {t:"not", e:unary()}; }
    return primary();
  }
  function primary(){
    var tk = peek();
    if (tk.k === "num"){ p++; return {t:"num", v:tk.v}; }
    if (is("(")){ p++; var e = expr(); eat(")"); return e; }
    if (tk.k === "id"){
      p++;
      if (is("[")){ p++; var ix = expr(); eat("]"); return {t:"idx", name:tk.v, idx:ix, line:tk.line}; }
      if (is("(")) throw new SimError(tk.line, "команду «" + tk.v + "()» не можна використовувати всередині виразу");
      return {t:"var", name:tk.v, line:tk.line};
    }
    throw new SimError(tk.line, tk.k === "eof" ? "програма обірвалась" : "незрозуміло «" + tk.v + "»");
  }
  return program();
}

/* ---------- Виконання ---------- */
var CONST = {HIGH:1, LOW:0, OUTPUT:1, INPUT:0, INPUT_PULLUP:2, true:1, false:0, LED_BUILTIN:13};
var KNOWN = ["pinMode","digitalWrite","analogWrite","delay"];

function Machine(prog, pins){
  this.prog = prog; this.pins = pins;
  this.mode = {}; this.val = {}; this.pwm = {};
  this.globals = {vars:{}, parent:null};
  this.warns = []; this.writes = []; this.steps = 0;
}
Machine.prototype.level = function(pin){
  if (this.pwm[pin] != null && this.mode[pin] === 1) return Math.max(0, Math.min(1, this.pwm[pin] / 255));
  if (this.val[pin]) return this.mode[pin] === 1 ? 1 : 0.15;
  return 0;
};
Machine.prototype.levels = function(){ var m = this; return m.pins.map(function(p){ return m.level(p); }); };
Machine.prototype.warn = function(w){ if (this.warns.indexOf(w) < 0) this.warns.push(w); };
Machine.prototype.lookup = function(env, name, line){
  for (var e = env; e; e = e.parent) if (name in e.vars) return e;
  if (name in CONST) return null;
  throw new SimError(line, "змінна «" + name + "» не оголошена");
};
Machine.prototype.ev = function(x, env){
  var m = this;
  switch (x.t){
    case "num": return x.v;
    case "var": { var e = m.lookup(env, x.name, x.line); var v = e ? e.vars[x.name] : CONST[x.name];
      if (Array.isArray(v)) throw new SimError(x.line, "«" + x.name + "» — це масив, потрібен номер елемента: " + x.name + "[i]");
      return v; }
    case "idx": { var e2 = m.lookup(env, x.name, x.line); var a = e2 && e2.vars[x.name];
      if (!Array.isArray(a)) throw new SimError(x.line, "«" + x.name + "» — не масив");
      var i = m.ev(x.idx, env);
      if (i < 0 || i >= a.length) throw new SimError(x.line, "номер " + i + " виходить за межі масиву " + x.name + " (елементів: " + a.length + ", номери від 0 до " + (a.length - 1) + ")");
      return a[i]; }
    case "neg": return -m.ev(x.e, env);
    case "not": return m.ev(x.e, env) ? 0 : 1;
    case "bin": {
      var l = m.ev(x.l, env);
      if (x.op === "&&") return l && m.ev(x.r, env) ? 1 : 0;
      if (x.op === "||") return l || m.ev(x.r, env) ? 1 : 0;
      var r = m.ev(x.r, env);
      switch (x.op){
        case "+": return l + r; case "-": return l - r; case "*": return l * r;
        case "/": if (r === 0) throw new SimError(0, "ділення на нуль"); return Math.trunc(l / r);
        case "%": if (r === 0) throw new SimError(0, "ділення на нуль"); return l % r;
        case "<": return l < r ? 1 : 0; case "<=": return l <= r ? 1 : 0;
        case ">": return l > r ? 1 : 0; case ">=": return l >= r ? 1 : 0;
        case "==": return l === r ? 1 : 0; case "!=": return l !== r ? 1 : 0;
      }
    }
  }
  throw new SimError(0, "невідомий вираз");
};
Machine.prototype.tick = function(line){
  if (++this.steps > 20000) throw new SimError(line, "програма виконує тисячі дій без жодної паузи — схоже на нескінченний цикл або забутий delay()");
};
Machine.prototype.exec = function*(s, env){
  var m = this;
  m.tick(s.line);
  switch (s.t){
    case "nop": return;
    case "block": { var inner = {vars:{}, parent:env}; for (var i = 0; i < s.body.length; i++) yield* m.exec(s.body[i], inner); return; }
    case "decl": s.items.forEach(function(it){
        env.vars[it.name] = it.arr ? it.init.els.map(function(e){ return m.ev(e, env); }) : it.init ? m.ev(it.init, env) : 0;
      }); return;
    case "assign": {
      var e = m.lookup(env, s.name, s.line);
      if (!e) throw new SimError(s.line, "«" + s.name + "» — стала, її не можна змінити");
      var v = m.ev(s.val, env), cur = e.vars[s.name];
      e.vars[s.name] = s.op === "=" ? v : s.op === "+=" ? cur + v : s.op === "-=" ? cur - v : s.op === "*=" ? cur * v : Math.trunc(cur / v);
      return; }
    case "aset": {
      var e3 = m.lookup(env, s.name, s.line), arr = e3 && e3.vars[s.name];
      if (!Array.isArray(arr)) throw new SimError(s.line, "«" + s.name + "» — не масив");
      var ix = m.ev(s.idx, env);
      if (ix < 0 || ix >= arr.length) throw new SimError(s.line, "номер " + ix + " виходить за межі масиву " + s.name);
      var v2 = m.ev(s.val, env);
      arr[ix] = s.op === "=" ? v2 : s.op === "+=" ? arr[ix] + v2 : s.op === "-=" ? arr[ix] - v2 : s.op === "*=" ? arr[ix] * v2 : Math.trunc(arr[ix] / v2);
      return; }
    case "for": {
      var fe = {vars:{}, parent:env};
      if (s.init) yield* m.exec(s.init, fe);
      while (!s.cond || m.ev(s.cond, fe)){
        yield* m.exec(s.body, fe);
        if (s.upd) yield* m.exec(s.upd, fe);
        m.tick(s.line);
      }
      return; }
    case "while": while (m.ev(s.cond, env)){ yield* m.exec(s.body, env); m.tick(s.line); } return;
    case "if": if (m.ev(s.cond, env)) yield* m.exec(s.then, env); else if (s.els) yield* m.exec(s.els, env); return;
    case "call": {
      var a = s.args.map(function(x){ return m.ev(x, env); });
      var need = {pinMode:2, digitalWrite:2, analogWrite:2, delay:1}[s.name];
      if (need == null){
        if (s.name === "tone" || s.name === "noTone") return;
        var near = KNOWN.filter(function(k){ return k.toLowerCase() === s.name.toLowerCase(); })[0];
        throw new SimError(s.line, "невідома команда «" + s.name + "»" + (near ? ". Може, «" + near + "»? Великі й малі літери важливі." : ""));
      }
      if (a.length !== need) throw new SimError(s.line, s.name + "() потребує " + need + (need === 1 ? " значення" : " значення через кому") + ", а отримала " + a.length);
      if (s.name === "delay"){
        if (a[0] < 0) throw new SimError(s.line, "delay() не може бути від'ємним");
        m.steps = 0; yield a[0]; return;
      }
      var pin = a[0];
      if (m.pins.indexOf(pin) < 0 && s.name !== "pinMode") m.warn("На піні " + pin + " немає світлодіода (світлодіоди на пінах " + m.pins.join(", ") + ").");
      if (s.name === "pinMode"){ m.mode[pin] = a[1]; return; }
      if (s.name === "digitalWrite"){
        m.val[pin] = a[1] ? 1 : 0; m.pwm[pin] = null;
        if (m.mode[pin] !== 1 && a[1]) m.warn("Пін " + pin + " світиться тьмяно: для нього не виконано pinMode(" + pin + ", OUTPUT).");
        if (a[1]) m.writes.push(pin);
        return;
      }
      if (s.name === "analogWrite"){
        m.pwm[pin] = Math.max(0, Math.min(255, a[1])); m.val[pin] = a[1] > 0 ? 1 : 0; m.mode[pin] = 1;
        return;
      }
    }
  }
};
Machine.prototype.boot = function*(){
  for (var i = 0; i < this.prog.globals.length; i++) yield* this.exec(this.prog.globals[i], this.globals);
  yield* this.exec(this.prog.funcs.setup, this.globals);
};
Machine.prototype.loopOnce = function*(){ yield* this.exec(this.prog.funcs.loop, this.globals); };

function compile(code){ return parse(code); }

/* Сухий прогін: setup + один loop. snaps — стан світлодіодів під час кожної паузи. */
function dry(prog, pins){
  var m = new Machine(prog, pins), snaps = [], total = 0, err = null;
  try {
    var g = m.boot(), r;
    while (!(r = g.next()).done){ snaps.push({lv:m.levels(), ms:r.value}); total += r.value; }
    var setupSnaps = snaps.length;
    m.writes = [];
    g = m.loopOnce();
    while (!(r = g.next()).done){ snaps.push({lv:m.levels(), ms:r.value}); total += r.value; if (snaps.length > 2000) break; }
    snaps = snaps.slice(setupSnaps);
  } catch (e){ err = e.message || String(e); }
  return {snaps:snaps, writes:m.writes, warns:m.warns, error:err, totalMs:total, end:m.levels()};
}

/* Живий запуск з анімацією */
function run(prog, board, onMsg){
  var m = new Machine(prog, board.pins), stopped = false, timer = null, g = m.boot(), inLoop = false, idle = 0;
  function step(){
    if (stopped) return;
    try {
      var r;
      for (;;){
        r = g.next();
        if (r.done){
          if (!inLoop){ inLoop = true; }
          else if (idle > 3){ board.show(m.levels()); onMsg && onMsg("warn", "У loop() немає delay(): світлодіоди перемикаються так швидко, що око нічого не бачить. Додай паузи."); stop(); return; }
          idle++; g = m.loopOnce(); continue;
        }
        idle = 0;
        board.show(m.levels());
        if (m.warns.length) onMsg && onMsg("warn", m.warns.join(" "));
        timer = setTimeout(step, Math.max(16, r.value));
        return;
      }
    } catch (e){
      board.show(m.levels());
      onMsg && onMsg("error", e.message || String(e));
      stop();
    }
  }
  function stop(){ stopped = true; clearTimeout(timer); }
  board.show(m.levels());
  step();
  return {stop:function(){ stop(); board.show(board.pins.map(function(){ return 0; })); }};
}

/* Плата зі світлодіодами */
var COLORS = ["#ff3b3b","#ffb020","#33d17a","#3b8bff","#d94bff","#ffffff","#ff7ab8","#00e0e0"];
function board(sel, pins){
  var root = typeof sel === "string" ? document.querySelector(sel) : sel;
  root.classList.add("asim-board");
  root.innerHTML = '<div class="asim-chip">ARDUINO UNO</div><div class="asim-leds">' +
    pins.map(function(p, i){
      return '<div class="asim-led"><div class="asim-bulb" style="--c:' + COLORS[i % COLORS.length] + '"></div><div class="asim-pin">пін ' + p + '</div></div>';
    }).join("") + "</div>";
  var bulbs = root.querySelectorAll(".asim-bulb");
  return {
    pins:pins,
    show:function(lv){ lv.forEach(function(v, i){ bulbs[i].style.setProperty("--on", v); bulbs[i].classList.toggle("lit", v > 0); }); }
  };
}

var css = document.createElement("style");
css.textContent =
  ".asim-board{background:#0f5c4a;border-radius:14px;padding:12px 10px 10px;color:#d9fff2;box-shadow:inset 0 0 0 3px #0b4537}" +
  ".asim-chip{font:800 12px/1 ui-monospace,Menlo,monospace;letter-spacing:.12em;opacity:.8;margin-bottom:10px}" +
  ".asim-leds{display:flex;justify-content:space-around;gap:6px}" +
  ".asim-led{display:flex;flex-direction:column;align-items:center;gap:6px}" +
  ".asim-bulb{--on:0;width:34px;height:34px;border-radius:50% 50% 40% 40%;background:var(--c);opacity:calc(.22 + var(--on)*.78);" +
  "box-shadow:0 0 calc(var(--on)*26px) calc(var(--on)*6px) var(--c);border:2px solid rgba(255,255,255,.25);transition:opacity .05s,box-shadow .05s}" +
  ".asim-pin{font:700 12px/1 ui-monospace,Menlo,monospace}";
document.head.appendChild(css);

window.ArduinoSim = {compile:compile, dry:dry, run:run, board:board};
})();
