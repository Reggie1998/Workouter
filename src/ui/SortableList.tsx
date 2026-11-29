import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { cx } from './index';

interface Drag {
  from: number;
  pointerId: number;
  startY: number;
  clientY: number;
  dy: number;
  to: number;
  shift: number;
  /** Item centres (client coords) measured at drag start. */
  centers: number[];
  scroller: HTMLElement | null; // null = window
  startScroll: number;
}

const EDGE = 90; // px from the visible edge where auto-scroll kicks in

function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
}
const scrollPos = (s: HTMLElement | null) => (s ? s.scrollTop : window.scrollY);
const visible = (s: HTMLElement | null) => (s ? s.getBoundingClientRect() : { top: 0, bottom: window.innerHeight });

/** Recompute offset and drop target for a pointer position (accounts for scrolling since start). */
function compute(d: Drag, clientY: number): Drag {
  const dy = clientY - d.startY + (scrollPos(d.scroller) - d.startScroll);
  const center = d.centers[d.from] + dy;
  let to = d.from;
  for (let j = d.from + 1; j < d.centers.length; j++) if (center > d.centers[j]) to = j;
  for (let j = d.from - 1; j >= 0; j--) if (center < d.centers[j]) to = j;
  return { ...d, clientY, dy, to };
}

/**
 * Vertical list reorderable by dragging a handle (touch, mouse or pen) or with
 * ArrowUp/ArrowDown on the focused handle. Auto-scrolls near the edges.
 * Calls `onReorder(from, to)` on drop.
 */
export function SortableList<T>({
  items,
  keyOf,
  onReorder,
  renderItem,
  className,
  itemLabel,
}: {
  items: T[];
  keyOf: (item: T, index: number) => string;
  onReorder: (from: number, to: number) => void;
  /** Render a row; place `handle` where the drag grip should be. */
  renderItem: (item: T, index: number, handle: ReactNode, dragging: boolean) => ReactNode;
  className?: string;
  itemLabel?: (item: T, index: number) => string;
}) {
  const refs = useRef<(HTMLLIElement | null)[]>([]);
  const listRef = useRef<HTMLUListElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const [drag, setDragState] = useState<Drag | null>(null);
  const setDrag = (d: Drag | null) => {
    dragRef.current = d;
    setDragState(d);
  };

  // Auto-scroll while the pointer is near the top/bottom of the visible area.
  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    let raf = 0;
    const tick = () => {
      const d = dragRef.current;
      if (!d) return;
      const { top, bottom } = visible(d.scroller);
      let v = 0;
      if (d.clientY < top + EDGE) v = -Math.min(18, Math.ceil((top + EDGE - d.clientY) / 5));
      else if (d.clientY > bottom - EDGE) v = Math.min(18, Math.ceil((d.clientY - (bottom - EDGE)) / 5));
      if (v) {
        const before = scrollPos(d.scroller);
        if (d.scroller) d.scroller.scrollTop += v;
        else window.scrollBy(0, v);
        if (scrollPos(d.scroller) !== before) setDrag(compute(d, d.clientY));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [dragging]);

  const start = (i: number) => (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* capture unsupported; moves still arrive while the pointer stays on the handle */
    }
    const rects = refs.current.slice(0, items.length).map((el) => el?.getBoundingClientRect());
    const r = rects[i];
    if (!r) return;
    const next = rects[i + 1] ?? rects[i - 1];
    const gap = next ? Math.max(0, i + 1 < rects.length ? next.top - r.bottom : r.top - next.bottom) : 8;
    const scroller = scrollParent(listRef.current);
    setDrag({
      from: i,
      pointerId: e.pointerId,
      startY: e.clientY,
      clientY: e.clientY,
      dy: 0,
      to: i,
      shift: r.height + gap,
      centers: rects.map((x) => (x ? x.top + x.height / 2 : 0)),
      scroller,
      startScroll: scrollPos(scroller),
    });
  };

  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.pointerId) return;
    setDrag(compute(d, e.clientY));
  };

  const end = (e: PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.pointerId) return;
    if (d.to !== d.from) onReorder(d.from, d.to);
    setDrag(null);
  };

  const key = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowUp' && i > 0) {
      e.preventDefault();
      onReorder(i, i - 1);
    } else if (e.key === 'ArrowDown' && i < items.length - 1) {
      e.preventDefault();
      onReorder(i, i + 1);
    }
  };

  const offset = (i: number) => {
    if (!drag) return 0;
    if (i === drag.from) return drag.dy;
    if (drag.from < drag.to && i > drag.from && i <= drag.to) return -drag.shift;
    if (drag.to < drag.from && i >= drag.to && i < drag.from) return drag.shift;
    return 0;
  };

  return (
    <ul ref={listRef} className={cx('space-y-2', className)}>
      {items.map((item, i) => {
        const isDragged = drag?.from === i;
        const handle = (
          <button
            type="button"
            aria-label={`Reorder ${itemLabel?.(item, i) ?? `item ${i + 1}`} (drag, or use arrow keys)`}
            className={cx(
              'flex h-10 w-8 shrink-0 cursor-grab touch-none select-none items-center justify-center rounded-lg text-xl text-slate-500 active:cursor-grabbing',
              isDragged && 'text-emerald-400',
            )}
            onPointerDown={start(i)}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={() => setDrag(null)}
            onKeyDown={key(i)}
          >
            ≡
          </button>
        );
        return (
          <li
            key={keyOf(item, i)}
            ref={(el) => {
              refs.current[i] = el;
            }}
            style={{ transform: `translateY(${offset(i)}px)` }}
            className={cx(
              'relative',
              isDragged ? 'z-10 rounded-2xl shadow-2xl shadow-black/60' : drag && 'transition-transform duration-150',
            )}
          >
            {renderItem(item, i, handle, isDragged)}
          </li>
        );
      })}
    </ul>
  );
}

/** Stable keys for lists that may contain the same id more than once. */
export function occurrenceKeys(ids: string[]): string[] {
  const seen = new Map<string, number>();
  return ids.map((id) => {
    const n = (seen.get(id) ?? 0) + 1;
    seen.set(id, n);
    return `${id}#${n}`;
  });
}
