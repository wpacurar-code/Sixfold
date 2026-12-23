import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type Modifier,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';

import { MAX_TEAM_SIZE, type GameContext, type TeamMember } from '@/domain';
import { layoutSpring } from '@/ui';

import { REORDER_INSTRUCTIONS, reorderAnnouncer, slotInfo, slotName } from './dock-model';
import { DockSlot, EmptySlot } from './dock-slot';
import type { DockActions } from './use-dock-actions';

/** Slots only move vertically. */
const lockToVerticalAxis: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/**
 * Uids that appeared since the previous render (not on mount), so only genuinely new members
 * animate in. Uses the "adjust state while rendering" pattern rather than an effect.
 */
function useFreshUids(members: readonly TeamMember[]): ReadonlySet<string> {
  const key = members.map((m) => m.uid).join(',');
  const [state, setState] = useState(() => ({
    key,
    known: new Set(key.split(',')),
    fresh: new Set<string>(),
  }));
  if (state.key !== key) {
    const uids = members.map((m) => m.uid);
    setState({
      key,
      known: new Set(uids),
      fresh: new Set(uids.filter((uid) => !state.known.has(uid))),
    });
  }
  return state.fresh;
}

export interface DockListProps {
  readonly members: readonly TeamMember[];
  readonly ctx: GameContext;
  readonly actions: DockActions;
  /** Called before opening the editor or focusing search (the mobile sheet closes itself). */
  readonly onNavigate?: () => void;
}

/** The six slots: sortable filled slots followed by empty ones. */
export function DockList({ members, ctx, actions, onNavigate }: DockListProps) {
  const infos = useMemo(() => members.map((m) => slotInfo(m, ctx)), [members, ctx]);
  const ids = useMemo(() => members.map((m) => m.uid), [members]);
  const fresh = useFreshUids(members);
  const [dragging, setDragging] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const announcements = useMemo((): Announcements => {
    const nameOf = (id: UniqueIdentifier) => {
      const info = infos.find((i) => i.uid === id);
      return info ? slotName(info) : 'Pokémon';
    };
    const indexOf = (id: UniqueIdentifier) => ids.indexOf(String(id));
    const total = ids.length;
    return {
      onDragStart: ({ active }) =>
        reorderAnnouncer.start(nameOf(active.id), indexOf(active.id), total),
      // Over itself (right after pickup, or back home): keep the previous announcement.
      onDragOver: ({ active, over }) =>
        over && over.id !== active.id
          ? reorderAnnouncer.over(nameOf(active.id), indexOf(over.id), total)
          : undefined,
      onDragEnd: ({ active, over }) =>
        reorderAnnouncer.end(nameOf(active.id), indexOf((over ?? active).id), total),
      onDragCancel: ({ active }) => reorderAnnouncer.cancel(nameOf(active.id), indexOf(active.id)),
    };
  }, [infos, ids]);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const from = ids.indexOf(String(active.id));
    const to = over ? ids.indexOf(String(over.id)) : -1;
    if (from !== -1 && to !== -1 && from !== to) actions.move(from, to);
    // Re-enable layout animation only after the reordered list has rendered: dnd-kit already
    // animated the drop, and a second (layout) animation would replay it from the old spot.
    requestAnimationFrame(() => {
      setDragging(false);
    });
  };

  const navigateThen = (fn: () => void) => () => {
    onNavigate?.();
    fn();
  };

  const full = members.length >= MAX_TEAM_SIZE;
  const empties = Math.max(0, MAX_TEAM_SIZE - members.length);
  const layout = dragging ? false : 'position';
  // Measure only when the slots change: Motion works in page coordinates, so in this sticky
  // panel any other render would animate the page's scroll.
  const order = ids.join();

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[lockToVerticalAxis]}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: REORDER_INSTRUCTIONS },
      }}
      onDragStart={() => {
        setDragging(true);
      }}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setDragging(false);
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ol aria-label="Team slots" className="flex flex-col gap-2">
          <AnimatePresence initial={false} mode="popLayout">
            {members.map((member, index) => {
              const info = infos[index];
              if (!info) return null;
              return (
                <motion.li
                  key={member.uid}
                  layout={layout}
                  layoutDependency={order}
                  transition={layoutSpring}
                  exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
                >
                  <DockSlot
                    member={member}
                    info={info}
                    index={index}
                    fresh={fresh.has(member.uid)}
                    onEdit={navigateThen(() => {
                      actions.edit(member.uid);
                    })}
                    onDuplicate={
                      full
                        ? null
                        : () => {
                            actions.duplicate(member.uid);
                          }
                    }
                    onMoveUp={
                      index === 0
                        ? null
                        : () => {
                            actions.move(index, index - 1);
                          }
                    }
                    onMoveDown={
                      index === members.length - 1
                        ? null
                        : () => {
                            actions.move(index, index + 1);
                          }
                    }
                    onRemove={() => {
                      actions.remove(member.uid);
                    }}
                  />
                </motion.li>
              );
            })}
            {Array.from({ length: empties }, (_, i) => {
              const index = members.length + i;
              return (
                <motion.li
                  key={`empty-${String(index)}`}
                  layout={layout}
                  layoutDependency={order}
                  transition={layoutSpring}
                >
                  <EmptySlot index={index} onAdd={navigateThen(actions.focusSearch)} />
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
      </SortableContext>
    </DndContext>
  );
}
