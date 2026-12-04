/**
 * Последовательная прокрутка фильтров и выдачи на мобильных.
 *
 * Вёрстка (см. @media (max-width: 768px) в app.css) даёт .app-body запас
 * прокрутки ровно на высоту блока фильтров. Дальше всё делает нативный
 * scroll chaining, кроме одного места: пока фильтры не скрылись, выдача не
 * должна прокручиваться сама — иначе жест в выдаче утащил бы её вверх раньше,
 * чем освободился экран. Поэтому выдача сидит с overflow: hidden, а этот
 * модуль включает ей overflow-y: auto в тот момент, когда фильтры уже убраны.
 *
 * Обратно ничего перехватывать не нужно: выдача доскролливается до верха,
 * упарывается, и браузер сам передаёт прокрутку .app-body — фильтры
 * возвращаются, а когда родитель доходит до нуля, выдача снова запирается.
 *
 * Ничего не перехватываем из жестов, поэтому инерция и колесящий скролл
 * остаются нативными.
 */

/** Должно совпадать с брейкпоинтом мобильной раскладки в app.css. */
const MOBILE_QUERY = "(max-width: 768px)";

/**
 * @param page прокручиваемый контейнер интерфейса (.app-body)
 * @param panel блок выдачи (.main), которому включаем внутренний скролл
 * @returns функция отключения слушателей
 */
export function initScrollChain(
  page: HTMLElement,
  panel: HTMLElement,
): () => void {
  const mobile = window.matchMedia(MOBILE_QUERY);

  const sync = () => {
    // Вне мобильной раскладки правила берёт на себя CSS (у выдачи свой скролл).
    if (!mobile.matches) {
      panel.style.overflowY = "";
      return;
    }

    const room = page.scrollHeight - page.clientHeight;
    // Допуск в 1px: на дробных высотах упор иначе не детектировался бы.
    const filtersHidden = room <= 0 || page.scrollTop >= room - 1;
    panel.style.overflowY = filtersHidden ? "auto" : "hidden";
  };

  page.addEventListener("scroll", sync, { passive: true });
  window.addEventListener("resize", sync);
  mobile.addEventListener("change", sync);
  sync();

  return () => {
    page.removeEventListener("scroll", sync);
    window.removeEventListener("resize", sync);
    mobile.removeEventListener("change", sync);
    panel.style.overflowY = "";
  };
}
