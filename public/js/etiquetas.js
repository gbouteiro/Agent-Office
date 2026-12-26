// Etiquetas da cena sem sobreposições: quando duas se tocam, fica a mais importante e a outra apaga-se até haver espaço.
const RANK = [['.label.selected', 9], ['.label.alert', 8], ['.label:has(.badge.stuck:not([hidden]), .badge.err:not([hidden]))', 7], ['.room-sign', 6], ['.pizza-tag', 6], ['.label:has(.badge:not([hidden]))', 5], ['.label', 4], ['.cat-bubble', 3], ['.rack-tag', 2], ['.city-tag', 2], ['.intern-tag', 1]];
const EVERY = 250, GAP = 2;

export function createDeclutter(root) {
  let next = 0;
  return () => {
    const now = performance.now(); if (now < next) return; next = now + EVERY;
    const items = [...root.querySelectorAll('.label, .room-sign, .rack-tag, .city-tag, .intern-tag, .pizza-tag, .cat-bubble')].flatMap((el) => {
      const r = el.getBoundingClientRect(); if (!r.width) return [];
      // quem já está à vista tem uma pequena vantagem, para não piscar
      return [{ el, r, rank: RANK.find(([s]) => el.matches(s))[1] + (el.classList.contains('dodged') ? 0 : .5) }];
    }).sort((a, b) => b.rank - a.rank);
    const kept = [];
    for (const { el, r, rank } of items) {
      el.style.zIndex = Math.ceil(rank);
      const hit = kept.some((k) => r.left < k.right + GAP && r.right > k.left - GAP && r.top < k.bottom + GAP && r.bottom > k.top - GAP);
      el.classList.toggle('dodged', hit); if (!hit) kept.push(r);
    }
  };
}
