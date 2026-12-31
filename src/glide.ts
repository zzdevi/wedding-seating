/** When guests are seated, undone or loaded in one go, their cards travel to the new place instead of jumping. */
const MOVES = '[data-action="auto"], [data-action="undo"], [data-action="sample"]';

export function glideGuests(): void {
  document.addEventListener(
    'click',
    (event) => {
      if (!(event.target instanceof Element) || !event.target.closest(MOVES)) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('animate' in Element.prototype)) return;
      const from = new Map<string, DOMRect>();
      document.querySelectorAll<HTMLElement>('[data-guest-id]').forEach((card) => from.set(card.dataset.guestId!, card.getBoundingClientRect()));
      requestAnimationFrame(() => {
        let order = 0;
        document.querySelectorAll<HTMLElement>('[data-guest-id]').forEach((card) => {
          const old = from.get(card.dataset.guestId!);
          const now = card.getBoundingClientRect();
          if (old && old.left === now.left && old.top === now.top) return;
          if (now.bottom < 0 || now.top > window.innerHeight) return;
          const start = old ? `translate(${old.left - now.left}px, ${old.top - now.top}px)` : 'translateY(24px) scale(0.96)';
          card.animate(
            [{ transform: start, opacity: old ? 1 : 0 }, { transform: 'none', opacity: 1 }],
            { duration: 620, delay: Math.min(order++, 24) * 28, easing: 'cubic-bezier(0.77, 0, 0.175, 1)', fill: 'backwards' },
          );
        });
      });
    },
    true,
  );
}
