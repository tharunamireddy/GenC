'use client';

import { useEffect, type PointerEvent } from 'react';
import { useReducedMotion, useSpring, useTransform } from 'motion/react';

const settle = { stiffness: 430, damping: 32, mass: 0.55 };

// Move the near edge while the far edge stays anchored to the selected control.
export function useLensPull(selection: string, disabled = false) {
  const reduced = useReducedMotion();
  const horizontal = useSpring(0, settle);
  const vertical = useSpring(0, settle);
  const scaleX = useTransform(horizontal, (pull) => 1 + Math.abs(pull));
  const scaleY = useTransform(vertical, (pull) => 1 + Math.abs(pull));
  const x = useTransform(horizontal, (pull) => `${pull * 50}%`);
  const y = useTransform(vertical, (pull) => `${pull * 50}%`);

  useEffect(() => {
    horizontal.jump(0);
    vertical.jump(0);
  }, [selection, disabled, reduced, horizontal, vertical]);

  function release() {
    horizontal.set(0);
    vertical.set(0);
  }

  function follow(event: PointerEvent<HTMLElement>) {
    if (reduced || disabled || event.pointerType !== 'mouse' || event.buttons) return;
    const rail = event.currentTarget;
    const active = rail.querySelector<HTMLElement>('[aria-pressed="true"], [aria-current]');
    if (!active) return;
    const bounds = active.getBoundingClientRect();
    const upright = getComputedStyle(rail).flexDirection === 'column';
    const size = upright ? bounds.height : bounds.width;
    if (!size) return;
    const offset = upright ? event.clientY - bounds.top : event.clientX - bounds.left;
    const direction = Math.max(-1, Math.min(1, 2 * offset / size - 1));
    const amount = direction * Math.min(9 / size, 0.13);
    horizontal.set(upright ? 0 : amount);
    vertical.set(upright ? amount : 0);
  }

  return {
    events: { onPointerMove: follow, onPointerLeave: release, onPointerCancel: release, onPointerDown: release, onKeyDown: release },
    style: { x, y, scaleX, scaleY },
  };
}
