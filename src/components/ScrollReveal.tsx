import React, { useEffect, useRef, useState } from 'react';

type RevealDirection = 'up' | 'left' | 'right' | 'scale';

interface ScrollRevealProps {
  children: React.ReactNode;
  direction?: RevealDirection;
  delay?: number;
  className?: string;
}

const HIDDEN_STATE_CLASSES: Record<RevealDirection, string> = {
  up: 'opacity-0 blur-[2px] translate-y-8 scale-[0.97]',
  left: 'opacity-0 blur-[2px] -translate-x-8',
  right: 'opacity-0 blur-[2px] translate-x-8',
  scale: 'opacity-0 blur-[2px] scale-90',
};

function prefersReducedMotionOrNoObserver(): boolean {
  if (typeof window === 'undefined') return true;
  if (typeof window.IntersectionObserver === 'undefined') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function ScrollReveal({
  children,
  direction = 'up',
  delay = 0,
  className = '',
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(
    prefersReducedMotionOrNoObserver
  );

  useEffect(() => {
    if (isVisible) return;
    const node = ref.current;
    if (!node) return;

    const reveal = () => {
      setIsVisible(true);
      observer.disconnect();
      window.removeEventListener('scroll', checkPassedViewport);
    };

    const checkPassedViewport = () => {
      const rect = node.getBoundingClientRect();
      if (rect.bottom <= 0) {
        reveal();
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            reveal();
            break;
          }
        }
      },
      {
        threshold: 0.12,
        rootMargin: '0px 0px -40px 0px',
      }
    );

    observer.observe(node);
    window.addEventListener('scroll', checkPassedViewport, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', checkPassedViewport);
    };
  }, [isVisible]);

  const stateClasses = isVisible
    ? 'opacity-100 translate-y-0 translate-x-0 scale-100 blur-0'
    : HIDDEN_STATE_CLASSES[direction];

  return (
    <div
      ref={ref}
      style={delay > 0 ? { transitionDelay: `${delay}ms` } : undefined}
      className={`transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${stateClasses} ${className}`.trim()}
    >
      {children}
    </div>
  );
}
