import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

export type DropTarget =
  | { kind: 'cell'; row: number; col: number }
  | { kind: 'reserve'; playerId: string }
  | { kind: 'captured'; playerId: string };

export interface GhostState {
  pieceId: string;
  x: number;
  y: number;
  over: DropTarget | null;
}

const DRAG_THRESHOLD = 3;

function readTarget(element: Element | null): DropTarget | null {
  if (!element) return null;
  const cell = element.closest('[data-cell]');
  if (cell instanceof HTMLElement) {
    const [row, col] = (cell.dataset.cell ?? '').split(',').map(Number);
    if (Number.isFinite(row) && Number.isFinite(col)) return { kind: 'cell', row, col };
  }
  const captured = element.closest('[data-drop-captured]');
  if (captured instanceof HTMLElement && captured.dataset.dropCaptured) {
    return { kind: 'captured', playerId: captured.dataset.dropCaptured };
  }
  const reserve = element.closest('[data-drop-reserve]');
  if (reserve instanceof HTMLElement && reserve.dataset.dropReserve) {
    return { kind: 'reserve', playerId: reserve.dataset.dropReserve };
  }
  return null;
}

export function hitTest(x: number, y: number): DropTarget | null {
  const stack = typeof document.elementsFromPoint === 'function' ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)];
  for (const element of stack) {
    if (!(element instanceof Element)) continue;
    if (element.closest('[data-drag-ghost],[data-dragging-source]')) continue;
    const target = readTarget(element);
    if (target) return target;
  }
  return null;
}

type DragListeners = {
  move: (event: PointerEvent) => void;
  up: (event: Event) => void;
  dragStart: (event: Event) => void;
};

function clearBodyDragStyle() {
  document.body.style.userSelect = '';
  document.body.style.cursor = '';
}

export function useBoardDrag(onDrop: (pieceId: string, target: DropTarget) => void) {
  const draggingId = useRef<string | null>(null);
  const pointerId = useRef<number | null>(null);
  const moved = useRef(false);
  const origin = useRef({ x: 0, y: 0 });
  const suppressClick = useRef(false);
  const onDropRef = useRef(onDrop);
  const listeners = useRef<DragListeners | null>(null);
  const [ghost, setGhost] = useState<GhostState | null>(null);

  onDropRef.current = onDrop;

  useEffect(() => {
    return () => {
      detach(listeners.current);
      listeners.current = null;
      clearBodyDragStyle();
    };
  }, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>, pieceId: string) => {
    if (event.button !== 0) return;
    if (draggingId.current) return;

    event.preventDefault();
    suppressClick.current = false;
    draggingId.current = pieceId;
    pointerId.current = event.pointerId;
    moved.current = false;
    origin.current = { x: event.clientX, y: event.clientY };

    const onMove = (moveEvent: PointerEvent) => {
      if (pointerId.current !== null && moveEvent.pointerId !== pointerId.current) return;
      const id = draggingId.current;
      if (!id) return;
      const distance = Math.hypot(moveEvent.clientX - origin.current.x, moveEvent.clientY - origin.current.y);
      if (moveEvent.cancelable) moveEvent.preventDefault();
      if (!moved.current && distance < DRAG_THRESHOLD) return;
      moved.current = true;
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'grabbing';
      setGhost({
        pieceId: id,
        x: moveEvent.clientX,
        y: moveEvent.clientY,
        over: hitTest(moveEvent.clientX, moveEvent.clientY),
      });
    };

    const finish = (upEvent: { clientX: number; clientY: number }) => {
      detach(listeners.current);
      listeners.current = null;
      const id = draggingId.current;
      const didMove = moved.current;
      draggingId.current = null;
      pointerId.current = null;
      moved.current = false;
      clearBodyDragStyle();
      setGhost(null);
      if (!didMove || !id) return;
      suppressClick.current = true;
      const over = hitTest(upEvent.clientX, upEvent.clientY);
      if (over) onDropRef.current(id, over);
    };

    const onUp = (upEvent: Event) => {
      if (upEvent instanceof PointerEvent && pointerId.current !== null && upEvent.pointerId !== pointerId.current) {
        return;
      }
      const point =
        upEvent instanceof PointerEvent || upEvent instanceof MouseEvent
          ? upEvent
          : { clientX: origin.current.x, clientY: origin.current.y };
      finish(point);
    };

    const dragStart = (dragEvent: Event) => dragEvent.preventDefault();
    const bundle: DragListeners = { move: onMove, up: onUp, dragStart };
    listeners.current = bundle;
    attach(bundle);
  };

  const consumeClick = () => {
    if (!suppressClick.current) return false;
    suppressClick.current = false;
    return true;
  };

  return { ghost, onPointerDown, consumeClick };
}

const LISTENER_OPTS: AddEventListenerOptions = { capture: true, passive: false };

function attach(bundle: DragListeners) {
  window.addEventListener('pointermove', bundle.move, LISTENER_OPTS);
  window.addEventListener('pointerup', bundle.up, LISTENER_OPTS);
  window.addEventListener('pointercancel', bundle.up, LISTENER_OPTS);
  window.addEventListener('dragstart', bundle.dragStart, LISTENER_OPTS);
}

function detach(bundle: DragListeners | null) {
  if (!bundle) return;
  window.removeEventListener('pointermove', bundle.move, LISTENER_OPTS);
  window.removeEventListener('pointerup', bundle.up, LISTENER_OPTS);
  window.removeEventListener('pointercancel', bundle.up, LISTENER_OPTS);
  window.removeEventListener('dragstart', bundle.dragStart, LISTENER_OPTS);
}
