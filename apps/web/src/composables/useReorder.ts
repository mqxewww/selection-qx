import { nextTick, ref } from "vue";

/**
 * Reorders a list in place from a handle in each row: dragged with a mouse, a finger or a pen, or moved
 * with the up and down arrow keys while focused. Rows are the `<li>` around the handles, all in the same
 * list. `onMoved` runs once a move is over.
 */
export function useReorder<T>(items: () => T[], onMoved?: () => void) {
  /** Index of the row being dragged. */
  const dragged = ref<number | null>(null);

  function move(from: number, to: number) {
    const list = items();
    const [item] = list.splice(from, 1);
    if (item !== undefined) list.splice(to, 0, item);
  }

  function onPointerDown(event: PointerEvent, index: number) {
    const list = (event.currentTarget as HTMLElement).closest("li")?.parentElement;
    if (event.button !== 0 || !list) return;
    event.preventDefault();
    dragged.value = index;
    let moved = false;

    // On the window, not the handle: Vue moves rows in the DOM, which would drop a pointer capture.
    function onPointerMove({ clientY }: PointerEvent) {
      const from = dragged.value;
      if (from === null) return;
      // The dragged row goes below every other row whose middle is above the pointer.
      const to = [...(list?.children ?? [])].filter((row, i) => {
        const { top, height } = row.getBoundingClientRect();
        return i !== from && top + height / 2 < clientY;
      }).length;
      if (to === from) return;
      move(from, to);
      dragged.value = to;
      moved = true;
    }
    function onPointerUp() {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      dragged.value = null;
      if (moved) onMoved?.();
    }
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  }

  async function onKeyDown(event: KeyboardEvent, index: number) {
    const to = { ArrowUp: index - 1, ArrowDown: index + 1 }[event.key];
    if (to === undefined || to < 0 || to >= items().length) return;
    event.preventDefault();
    const handle = event.currentTarget as HTMLElement;
    move(index, to);
    // Moving a focused element in the DOM can blur it.
    await nextTick();
    handle.focus();
    onMoved?.();
  }

  return { dragged, onPointerDown, onKeyDown };
}
