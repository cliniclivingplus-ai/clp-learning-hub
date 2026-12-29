"use client";
import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

/**
 * A list whose rows fold shut when they are removed, so the eye can follow
 * what left. Give each child a stable key through `items`.
 */
export function CollapseList<T>({
  items, getKey, children, className = "", gap = 0,
}: {
  items: T[];
  getKey: (item: T) => string;
  children: (item: T, index: number) => ReactNode;
  className?: string;
  /** Space under each row, in pixels. It folds away with the row. */
  gap?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <div className={className}>
      <AnimatePresence initial={false}>
        {items.map((item, index) => (
          <motion.div
            key={getKey(item)}
            initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto", transitionEnd: { overflow: "visible" } }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0, scaleY: 0.6, filter: "blur(3px)", overflow: "hidden" }}
            transition={{ duration: reduce ? 0.1 : 0.34, ease: [0.16, 1, 0.3, 1] }}
            style={{ transformOrigin: "top" }}
          >
            <div style={{ paddingBottom: gap }}>{children(item, index)}</div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
