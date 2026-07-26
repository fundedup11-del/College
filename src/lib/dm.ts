/**
 * Direct (1:1) messaging helpers.
 *
 * DMs reuse the existing `messages` table: a private message has BOTH a
 * `recipient_id` (so the participant RLS policy lets both people read it) and a
 * deterministic `room` id (so the existing realtime room-filter subscription
 * works without changes). No schema change is required.
 */

/**
 * Build a stable, symmetric room id for a pair of user ids, so both participants
 * resolve to the same channel regardless of who opens the thread first.
 */
export function dmRoomId(a: string, b: string): string {
  const [x, y] = [a, b].sort();
  return `dm:${x}:${y}`;
}

/** Returns true for a DM room id produced by {@link dmRoomId}. */
export function isDmRoom(room: string | null | undefined): boolean {
  return typeof room === "string" && room.startsWith("dm:");
}

/** Extract the other participant's id from a DM room, given my id. */
export function otherParticipant(room: string, myId: string): string | null {
  if (!isDmRoom(room)) return null;
  const [, x, y] = room.split(":");
  if (x === myId) return y;
  if (y === myId) return x;
  return null;
}
