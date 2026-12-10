import React from 'react';
import { motion } from 'motion/react';

export const EASE_CRAFT = [0.22, 1, 0.36, 1] as const;

export const SPRING_MODAL = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 30,
};

export function WoodReveal({
  children,
  className = '',
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  if (typeof IntersectionObserver === 'undefined') {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.5, delay, ease: EASE_CRAFT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function PageTransition({
  children,
  pageKey,
  className = '',
}: {
  children: React.ReactNode;
  pageKey: string;
  className?: string;
}) {
  return (
    <motion.div
      key={pageKey}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: EASE_CRAFT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function SwayingLantern({
  children,
  className = '',
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      animate={{ rotate: [-2.4, 2.4, -2.4] }}
      transition={{
        duration: 5.2,
        delay,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
      style={{ transformOrigin: 'top center' }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function FloatingSteam({
  children,
  className = '',
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      animate={{ y: [6, -16], opacity: [0, 0.55, 0] }}
      transition={{
        duration: 3.4,
        delay,
        repeat: Infinity,
        ease: 'easeOut',
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StampDrop({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 1.25, rotate: -6 }}
      animate={{ opacity: 1, scale: 1, rotate: -2 }}
      transition={{ duration: 0.45, delay: 0.12, ease: EASE_CRAFT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
