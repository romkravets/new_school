/* Рушій слайдів уроку. Показує по одному <section class="slide"> з .deck і масштабує сцену 1600×900 під вікно.
   Керування: → / пробіл / PageDown / клік — далі; ← / PageUp — назад; Home / End; F — повний екран.
   Номер слайда зберігається в адресі (#3), тож посиланням можна відкрити потрібний слайд.
   Друк (Ctrl+P → «Зберегти як PDF») дає по слайду на сторінку. */
(function(){
"use strict";
var slides = Array.prototype.slice.call(document.querySelectorAll(".deck > .slide"));
if (!slides.length) return;
var cur = 0;
var lessonHref = document.body.getAttribute("data-lesson") || "index.html";

var bar = document.createElement("div");
bar.className = "progress-line";
document.body.appendChild(bar);

var controls = document.createElement("nav");
controls.className = "controls";
controls.setAttribute("aria-label", "Керування слайдами");
controls.innerHTML =
  '<button type="button" data-act="prev" aria-label="Попередній слайд">←</button>' +
  '<span class="count" aria-live="polite"></span>' +
  '<button type="button" data-act="next" aria-label="Наступний слайд">→</button>' +
  '<button type="button" data-act="full">Повний екран</button>' +
  '<a href="' + lessonHref + '">До інтерактиву</a>';
document.body.appendChild(controls);
var count = controls.querySelector(".count");

function fit(){
  var s = Math.min(window.innerWidth / 1600, window.innerHeight / 900) * 0.96;
  slides.forEach(function(el){ el.style.transform = "scale(" + s + ")"; });
}
function show(i, updateHash){
  cur = Math.max(0, Math.min(slides.length - 1, i));
  slides.forEach(function(el, k){
    el.classList.toggle("active", k === cur);
    el.setAttribute("aria-hidden", k === cur ? "false" : "true");
  });
  count.textContent = (cur + 1) + " / " + slides.length;
  bar.style.width = ((cur + 1) / slides.length * 100) + "%";
  if (updateHash !== false && window.location.hash !== "#" + (cur + 1)) window.history.replaceState(null, "", "#" + (cur + 1));
}
function fromHash(){
  var n = parseInt(window.location.hash.slice(1), 10);
  return n >= 1 && n <= slides.length ? n - 1 : 0;
}
function toggleFull(){
  if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function(){});
  else if (document.exitFullscreen) document.exitFullscreen().catch(function(){});
}

controls.addEventListener("click", function(e){
  var b = e.target.closest("button[data-act]");
  if (!b) return;
  e.stopPropagation();
  if (b.dataset.act === "prev") show(cur - 1);
  else if (b.dataset.act === "next") show(cur + 1);
  else toggleFull();
});
document.querySelector(".deck").addEventListener("click", function(e){
  if (e.target.closest("a, button, input, select, textarea, details")) return;
  show(e.clientX < window.innerWidth / 4 ? cur - 1 : cur + 1);
});
document.addEventListener("keydown", function(e){
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target.closest && e.target.closest("input, textarea, select")) return;
  var k = e.key;
  if (k === "ArrowRight" || k === "PageDown" || (k === " " && !e.target.closest("button, a"))){ e.preventDefault(); show(cur + 1); }
  else if (k === "ArrowLeft" || k === "PageUp"){ e.preventDefault(); show(cur - 1); }
  else if (k === "Home"){ e.preventDefault(); show(0); }
  else if (k === "End"){ e.preventDefault(); show(slides.length - 1); }
  else if (k === "f" || k === "F" || k === "а" || k === "А"){ toggleFull(); }
});
window.addEventListener("resize", fit);
window.addEventListener("hashchange", function(){ show(fromHash(), false); });

fit();
show(fromHash(), false);
window.Slides = { show: show, count: slides.length, current: function(){ return cur; } };
})();
