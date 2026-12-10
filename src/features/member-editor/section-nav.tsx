import { motion } from 'motion/react';
import { useId } from 'react';

import { cn } from '@/lib/cn';
import { layoutSpring } from '@/ui';

import type { EditorSection, EditorSectionId } from './editor-model';

export interface SectionNavProps {
  readonly sections: readonly EditorSection[];
  readonly active: EditorSectionId | undefined;
  readonly errorSections: ReadonlySet<EditorSectionId>;
  readonly onJump: (section: EditorSectionId) => void;
}

/** Sticky mini-nav: Overview · Moves · Stats · Details, with a dot on sections that have errors. */
export function SectionNav({ sections, active, errorSections, onJump }: SectionNavProps) {
  const indicatorId = useId();
  return (
    <nav aria-label="Editor sections" className="-mb-px">
      <ul className="flex gap-1">
        {sections.map((section) => {
          const current = section.id === active;
          const hasErrors = errorSections.has(section.id);
          return (
            <li key={section.id}>
              <button
                type="button"
                aria-current={current ? 'location' : undefined}
                onClick={() => {
                  onJump(section.id);
                }}
                className={cn(
                  'relative flex h-10 cursor-pointer items-center gap-1.5 px-2.5 text-sm font-medium transition-colors duration-120 ease-standard focus-visible:outline-offset-[-2px]',
                  current ? 'text-fg' : 'text-muted hover:text-fg',
                )}
              >
                {section.label}
                {hasErrors && (
                  <>
                    <span aria-hidden className="size-1.5 rounded-full bg-danger" />
                    <span className="sr-only">(has problems)</span>
                  </>
                )}
                {current && (
                  <motion.span
                    layoutId={indicatorId}
                    transition={layoutSpring}
                    aria-hidden
                    className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-accent"
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
