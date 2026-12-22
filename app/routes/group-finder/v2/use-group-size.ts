import { useEffect, useSyncExternalStore } from 'react';

import { GROUP_SIZE_BATCH, type GroupSize, isGroupSize } from './group-size';

/**
 * Ranges read so far, shared by every card on the page. null: the read failed
 * or the id isn't a Group Finder group, so the card shows no range.
 */
const sizes = new Map<number, GroupSize | null>();
const requested = new Set<number>();
let queue: number[] = [];
const listeners = new Set<() => void>();

async function load(ids: number[]) {
  let found: Record<string, unknown> = {};
  try {
    const res = await fetch(`/api/group-sizes?ids=${ids.join(',')}`);
    if (!res.ok) throw new Error(String(res.status));
    found =
      ((await res.json()) as { sizes?: Record<string, unknown> }).sizes ?? {};
  } catch {
    // Rock down, offline or blocked: hide the range now, and let a card
    // mounted later (e.g. after navigating back) ask again.
    ids.forEach((id) => requested.delete(id));
  }
  for (const id of ids) {
    const size = found[id];
    sizes.set(id, isGroupSize(size) ? size : null);
  }
  listeners.forEach((listener) => listener());
}

/** Cards mounted in one render share a read, in batches of one page. */
function request(id: number) {
  if (requested.has(id)) return;
  requested.add(id);
  queue.push(id);
  if (queue.length > 1) return;
  setTimeout(() => {
    const ids = queue.sort((a, b) => a - b);
    queue = [];
    for (let i = 0; i < ids.length; i += GROUP_SIZE_BATCH) {
      void load(ids.slice(i, i + GROUP_SIZE_BATCH));
    }
  }, 0);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * A card's member range: the hit's `memberSizeRange` when it's a known range
 * (CFDP-4663). Otherwise it's read from `/api/group-sizes`: undefined while
 * loading (and on the server), null when there's none to show.
 */
export function useGroupSize(
  groupId: number | undefined,
  memberSizeRange?: unknown,
): GroupSize | null | undefined {
  const indexed = isGroupSize(memberSizeRange) ? memberSizeRange : null;
  const id =
    !indexed && Number.isInteger(groupId) && groupId! > 0 ? groupId! : null;
  useEffect(() => {
    if (id != null) request(id);
  }, [id]);
  const fetched = useSyncExternalStore(
    subscribe,
    () => (id == null ? null : sizes.get(id)),
    () => undefined,
  );
  return indexed ?? fetched;
}
