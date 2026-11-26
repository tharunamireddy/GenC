'use client';

import { useLensPull } from './use-lens-pull';
import { useEffect } from 'react';
import { motion, useReducedMotion, useSpring, useTransform, useVelocity } from 'motion/react';

const spring = { stiffness: 280, damping: 24, mass: 0.85 };

type Option = { value: string; label: string; href?: string };

export function VelocityTabs({
  options,
  value,
  onChange,
  label,
  disabled = false,
  actionGroup = false,
  className = '',
}: {
  options: readonly Option[];
  value: string;
  onChange: (value: string) => void;
  label: string;
  disabled?: boolean;
  actionGroup?: boolean;
  className?: string;
}) {
  const pull = useLensPull(value, disabled);
  const reduced = useReducedMotion();
  const target = options.findIndex((option) => option.value === value);
  const position = useSpring(Math.max(0, target), spring);
  const velocity = useVelocity(position);
  const x = useTransform(position, (current) => `${current * 100}%`);
  const stretch = useTransform(velocity, [-9, 0, 9], [1.18, 1, 1.18]);

  useEffect(() => {
    if (target >= 0) position.set(target);
  }, [position, target]);

  return (
    <div
      className={`velocity-tabs ${className}`}
      {...pull.events}
      role="group"
      aria-label={label}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      <motion.span
        aria-hidden="true"
        className="velocity-tabs-indicator"
        animate={{ opacity: target >= 0 ? 1 : 0 }}
        transition={{ duration: reduced ? 0 : 0.16 }}
        style={{
          x: reduced ? `${Math.max(0, target) * 100}%` : x,
          scaleX: reduced ? 1 : stretch,
          width: `calc((100% - 12px) / ${options.length})`,
        }}
      >
        <motion.span className="lens-surface" style={pull.style}/>
      </motion.span>
      {options.map((option) => {
        const interactions = {
          onClick: () => onChange(option.value),
        };

        return option.href ? (
          <a key={option.value} href={option.href} aria-current={option.value === value ? 'location' : undefined} {...interactions}>
            {option.label}
          </a>
        ) : (
          <button key={option.value} type="button" disabled={disabled} aria-pressed={actionGroup ? undefined : option.value === value} {...interactions}>
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
