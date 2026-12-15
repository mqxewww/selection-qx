import { nextTick, ref } from "vue";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const SLIDE = { duration: 200, easing: "ease-out" };

/**
 * Reorders a list in place from a handle in each row: dragged with a mouse, a finger or a pen, or moved
 * with the up and down arrow keys while focused. Rows are the `<li>` around the handles, all in the same
 * list; bind `rowStyle(index)` on them so the dragged row follows the pointer. `onMoved` runs once a
 * move is over.
 */
export function useReorder<T>(items: () => T[], onMoved?: () => void) {
  /** Index of the row being dragged. */
  const dragged = ref<number | null>(null);
  /** How far the dragged row is drawn from its place in the list, in pixels. */
  const offset = ref(0);

  /** Moves the item, then slides the rows whose place changed from where they were drawn. */
  async function move(list: Element, from: number, to: number, still?: Element) {
    const rows = [...list.children] as HTMLElement[];
    // `offsetTop` ignores transforms, so rows still sliding from a previous move are measured right.
    const before = rows.map((row) => row.offsetTop);
    const values = items();
    const [item] = values.splice(from, 1);
    if (item !== undefined) values.splice(to, 0, item);
    await nextTick();
    if (reducedMotion.matches) return;
    rows.forEach((row, i) => {
      const dy = (before[i] ?? 0) - row.offsetTop;
      if (dy && row !== still) {
        // Added to a slide still running, so a row never jumps.
        row.animate([{ translate: `0 ${dy}px` }, { translate: "0 0" }], {
          ...SLIDE,
          composite: "add",
        });
      }
    });
  }

  function onPointerDown(event: PointerEvent, index: number) {
    const row = (event.currentTarget as HTMLElement).closest("li");
    const list = row?.parentElement;
    if (event.button !== 0 || !row || !list) return;
    event.preventDefault();
    const startY = event.clientY;
    const startTop = row.offsetTop;
    // Where the row was grabbed, from its top.
    const grab = startY - row.getBoundingClientRect().top;
    let lastY = startY;
    let moving = false;
    let moved = false;
    dragged.value = index;
    offset.value = 0;
    document.documentElement.style.cursor = "grabbing";

    // The pointer's distance from where it started, minus how far the row's own place has moved.
    const follow = () => {
      offset.value = lastY - startY - (row.offsetTop - startTop);
    };

    // On the window, not the handle: Vue moves rows in the DOM, which would drop a pointer capture.
    const onPointerMove = async ({ clientY }: PointerEvent) => {
      lastY = clientY;
      follow();
      const from = dragged.value;
      if (moving || from === null) return;
      // The dragged row goes below every other row whose middle is above the pointer, both measured
      // in the list's layout (`offsetTop`), which slides and the drag's offset leave alone.
      const pointer = startTop + grab + clientY - startY;
      const to = [...list.children].filter((other, i) => {
        const { offsetTop, offsetHeight } = other as HTMLElement;
        return i !== from && offsetTop + offsetHeight / 2 < pointer;
      }).length;
      if (to === from) return;
      moving = true;
      dragged.value = to;
      await move(list, from, to, row);
      follow();
      moving = false;
      moved = true;
    };
    const onPointerUp = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      document.documentElement.style.cursor = "";
      if (!reducedMotion.matches) {
        row.animate([{ translate: `0 ${offset.value}px` }, { translate: "0 0" }], SLIDE);
      }
      dragged.value = null;
      offset.value = 0;
      if (moved) onMoved?.();
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  }

  async function onKeyDown(event: KeyboardEvent, index: number) {
    const to = { ArrowUp: index - 1, ArrowDown: index + 1 }[event.key];
    const handle = event.currentTarget as HTMLElement;
    const list = handle.closest("li")?.parentElement;
    if (to === undefined || to < 0 || to >= items().length || !list) return;
    event.preventDefault();
    await move(list, index, to);
    // Moving a focused element in the DOM can blur it.
    handle.focus();
    onMoved?.();
  }

  const rowStyle = (index: number) =>
    dragged.value === index ? { translate: `0 ${offset.value}px` } : undefined;

  return { dragged, rowStyle, onPointerDown, onKeyDown };
}
