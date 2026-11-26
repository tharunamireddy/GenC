type TransitionKind = 'theme' | 'sign-in' | 'sign-out';

export type RippleOrigin = { x: number; y: number };

export function centerOrigin(element: Element): RippleOrigin {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

export function pressOrigin(event: React.MouseEvent<HTMLButtonElement>): RippleOrigin {
  return event.detail ? { x: event.clientX, y: event.clientY } : centerOrigin(event.currentTarget);
}

export async function glassTransition(commit: () => void, kind: TransitionKind, origin: RippleOrigin) {
  if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) {
    commit();
    return;
  }

  const root = document.documentElement;
  const edge = document.createElement('div');
  edge.className = 'screen-glass';
  edge.setAttribute('aria-hidden', 'true');
  const radius = Math.hypot(Math.max(origin.x, innerWidth - origin.x), Math.max(origin.y, innerHeight - origin.y));
  root.style.setProperty('--drop-x', origin.x + 'px');
  root.style.setProperty('--drop-y', origin.y + 'px');
  root.style.setProperty('--drop-end', Math.ceil(radius + 20) + 'px');
  root.dataset.glassTransition = kind;
  document.body.append(edge);
  try {
    if (!document.startViewTransition) {
      edge.style.setProperty('--cover-tint', getComputedStyle(document.body).backgroundColor);
      edge.classList.add('screen-glass-fallback');
      commit();
      await Promise.allSettled(edge.getAnimations().map(animation => animation.finished));
      return;
    }
    // The browser keeps the outgoing pixels while the application commits the
    // destination. Both views are available throughout the reveal.
    const transition = document.startViewTransition(commit);
    await transition.finished;
  } finally {
    edge.remove();
    for (const property of ['--drop-x', '--drop-y', '--drop-end']) root.style.removeProperty(property);
    delete root.dataset.glassTransition;
  }
}
