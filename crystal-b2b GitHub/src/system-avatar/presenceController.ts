import { AVATAR_CONFIG as config } from './config';

export type Presence = { compact: boolean; hidden: boolean };

/**
 * Где аватар крупный, где маленький и где его нет вовсе.
 *
 * Крупный он только на первом экране: там под него оставлено место. Ниже он
 * ложился поверх заголовков и карточек, поэтому уменьшается. Рядом с полями
 * форм скрыт целиком: даже маленький закрывал бы то, что посетитель заполняет.
 */
export function observePresence(onChange: (presence: Presence) => void) {
  const hero = document.querySelector('.hero');
  const forms = config.avatar.hiddenNear.flatMap(selector => Array.from(document.querySelectorAll(selector)));
  const near = new Set<Element>();
  let compact = false;
  const emit = () => onChange({ compact, hidden: near.size > 0 });
  // Верх области сдвинут вниз: первый экран «виден», пока его нижний край не
  // поднялся выше этой линии. Иначе аватар менял бы размер в самом конце.
  const heroObserver = new IntersectionObserver(entries => {
    compact = !entries[entries.length - 1].isIntersecting;
    emit();
  }, { rootMargin: `-${config.avatar.heroLine * 100}% 0px 0px 0px` });
  const formObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) near.add(entry.target); else near.delete(entry.target);
    }
    emit();
  });
  if (hero) heroObserver.observe(hero);
  forms.forEach(form => formObserver.observe(form));
  return () => { heroObserver.disconnect(); formObserver.disconnect(); };
}
