import { Link } from '@tanstack/react-router';
import { ActivityIcon, HammerIcon, IdCardIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { useId } from 'react';

import { layoutSpring } from '@/ui';

const VIEWS = [
  { to: '/teams/$teamId/build', label: 'Build', icon: HammerIcon },
  { to: '/teams/$teamId/analysis', label: 'Analyze', icon: ActivityIcon },
  { to: '/teams/$teamId/card', label: 'Card', icon: IdCardIcon },
] as const;

/**
 * Build · Analyze · Card. Visually the design system's SegmentedControl, but built from router
 * links: these are pages, so they need link semantics (`aria-current`, middle-click, preload on
 * intent) rather than the control's radio-group semantics.
 */
export function TeamNav({ teamId, className }: { teamId: string; className?: string }) {
  const indicatorId = useId();
  return (
    <nav aria-label="Team views" className={className}>
      <ul className="flex items-center gap-0.5 rounded-md border border-subtle bg-surface-2 p-0.5">
        {VIEWS.map(({ to, label, icon: Icon }) => (
          <li key={to} className="flex-1">
            <Link
              to={to}
              params={{ teamId }}
              className="relative flex h-7 items-center justify-center gap-1.5 rounded-[8px] px-3 text-sm font-medium text-muted transition-colors duration-120 ease-standard hover:text-fg focus-visible:outline-offset-0 data-[status=active]:text-fg"
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId={indicatorId}
                      // Measure only when the view changes, never the page's scroll (see SegmentedControl).
                      layoutDependency={to}
                      transition={layoutSpring}
                      aria-hidden
                      className="absolute inset-0 rounded-[8px] border border-subtle bg-surface shadow-raised"
                    />
                  )}
                  <span className="relative inline-flex items-center gap-1.5">
                    <Icon aria-hidden className="size-4" />
                    {label}
                  </span>
                </>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
