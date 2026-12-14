/* Куди надсилати результати учнів — ваша Google Форма.
   Як заповнити:
   1. У формі: ⋮ → «Отримати попередньо заповнене посилання».
   2. Впишіть у поля 1, 2, 3, 4, 5 → «Отримати посилання» → скопіюйте.
   3. Посилання виглядає так:
      https://docs.google.com/forms/d/e/1FAIpQL.../viewform?usp=pp_url&entry.111=1&entry.222=2&entry.333=3&entry.444=4&entry.555=5
   4. Нижче в action замініть viewform на formResponse,
      а коди entry.… перенесіть у відповідні рядки.
   Поки action порожній, учні бачать підказку зробити скриншот. */
window.RESULTS_FORM = {
  action:  "https://docs.google.com/forms/d/e/1FAIpQLScKyCN1hrubgNvuCdao2VhrmjkGl1r1O3c85d6gHEc9g7bn7w/formResponse",
  student: "entry.1393351851",    // поле 1 «Учень»
  cls:     "entry.462555664",    // поле 2 «Клас»
  lesson:  "entry.852546702",    // поле 3 «Урок»
  score:   "entry.917278996",    // поле 4 «Бал»
  details: "entry.822502105"     // поле 5 «Деталі»
};
