import { useEffect, useState, type RefObject } from 'react';

import { sectionDomId, type EditorSection, type EditorSectionId } from './editor-model';

/**
 * The section whose top is nearest above the scroll container's upper third. Falls back to the
 * first section where IntersectionObserver is unavailable (jsdom).
 */
export function useActiveSection(
  container: RefObject<HTMLElement | null>,
  sections: readonly EditorSection[],
): EditorSectionId | undefined {
  const [active, setActive] = useState<EditorSectionId | undefined>(sections[0]?.id);
  const key = sections.map((s) => s.id).join(',');

  useEffect(() => {
    const root = container.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const visible = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) visible.set(entry.target.id, entry.isIntersecting);
        const first = sections.find((s) => visible.get(sectionDomId(s.id)));
        if (first) setActive(first.id);
      },
      { root, rootMargin: '0px 0px -66% 0px', threshold: 0 },
    );
    for (const section of sections) {
      const node = root.querySelector(`#${sectionDomId(section.id)}`);
      if (node) observer.observe(node);
    }
    return () => {
      observer.disconnect();
    };
    // `key` captures the section list; the array identity changes on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [container, key]);

  return active;
}
