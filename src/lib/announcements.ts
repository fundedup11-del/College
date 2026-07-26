/**
 * Announcement-dismissal persistence.
 *
 * Dismissals are stored server-side in `announcement_dismissals` so they sync
 * across devices. localStorage is kept as an offline-friendly mirror/fallback so
 * the UI still behaves if the network call fails.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

const LS_KEY = "dismissed_announcements";

function readLocal(): string[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || "[]");
  } catch {
    return [];
  }
}

function writeLocal(ids: string[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(LS_KEY, JSON.stringify([...new Set(ids)]));
}

/** Return the set of dismissed announcement ids, merging server + local state. */
export async function getDismissedAnnouncements(
  supabase: SupabaseClient,
  userId: string
): Promise<Set<string>> {
  const local = readLocal();
  try {
    const { data } = await supabase
      .from("announcement_dismissals")
      .select("announcement_id")
      .eq("user_id", userId);
    const server = (data || []).map((r: { announcement_id: string }) => r.announcement_id);
    const merged = [...new Set([...local, ...server])];
    writeLocal(merged);
    return new Set(merged);
  } catch {
    return new Set(local);
  }
}

/** Persist a dismissal both server-side and locally. */
export async function dismissAnnouncement(
  supabase: SupabaseClient,
  userId: string,
  announcementId: string
): Promise<void> {
  writeLocal([...readLocal(), announcementId]);
  try {
    await supabase
      .from("announcement_dismissals")
      .upsert(
        { user_id: userId, announcement_id: announcementId },
        { onConflict: "user_id, announcement_id" }
      );
  } catch {
    /* local mirror already updated; ignore network failure */
  }
}

/** Persist multiple dismissals at once. */
export async function dismissAnnouncements(
  supabase: SupabaseClient,
  userId: string,
  ids: string[]
): Promise<void> {
  if (ids.length === 0) return;
  writeLocal([...readLocal(), ...ids]);
  try {
    await supabase
      .from("announcement_dismissals")
      .upsert(
        ids.map((announcement_id) => ({ user_id: userId, announcement_id })),
        { onConflict: "user_id, announcement_id" }
      );
  } catch {
    /* ignore */
  }
}
