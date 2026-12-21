import { ref } from "vue";

interface Toast {
  id: number;
  tone: "success" | "error";
  message: string;
}

const DURATION = 5000;

// Module-level: one toast stack for the whole app, rendered by AppToasts.
const toasts = ref<Toast[]>([]);
const timers = new Map<
  number,
  { timeout: ReturnType<typeof setTimeout>; remaining: number; startedAt: number }
>();
let nextId = 0;

function schedule(id: number, delay: number) {
  timers.set(id, {
    timeout: setTimeout(() => dismiss(id), delay),
    remaining: delay,
    startedAt: Date.now(),
  });
}

function dismiss(id: number) {
  clearTimeout(timers.get(id)?.timeout);
  timers.delete(id);
  toasts.value = toasts.value.filter((toast) => toast.id !== id);
}

/** An error stays until it is closed, so it is never gone before being read. */
function show(tone: Toast["tone"], message: string) {
  const id = nextId++;
  toasts.value.push({ id, tone, message });
  if (tone === "success") schedule(id, DURATION);
}

/** Paused while the stack is hovered; each toast keeps its remaining time. */
function pause() {
  for (const timer of timers.values()) {
    clearTimeout(timer.timeout);
    timer.remaining -= Date.now() - timer.startedAt;
  }
}

function resume() {
  for (const [id, timer] of timers) schedule(id, timer.remaining);
}

export function useToast() {
  return {
    toasts,
    pause,
    resume,
    dismiss,
    success: (message: string) => show("success", message),
    error: (message: string) => show("error", message),
  };
}
