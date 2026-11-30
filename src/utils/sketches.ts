/**
 * Sketch versions in a conversation: the artist sends drafts (v1, v2…), the
 * client approves one. Approval is a separate message, so the history shows
 * every version and which one was approved; the latest approval wins.
 */

import type { Message } from "@/types/models";

type M = Pick<Message, "id" | "kind" | "sketchVersion" | "approvesMessageId" | "sentAt">;

export interface SketchState {
  /** Sketch message ids, oldest first. */
  sketchIds: string[];
  latestSketchId: string | null;
  approvedId: string | null;
  approvedVersion: number | null;
  /** Version number the artist's next sketch gets. */
  nextVersion: number;
  /** True when the latest sketch was sent after the last approval. */
  latestIsNewer: boolean;
}

export function sketchState(messages: M[]): SketchState {
  const sketches = messages.filter((m) => m.kind === "sketch");
  const versionOf = new Map(sketches.map((m) => [m.id, m.sketchVersion ?? 0]));
  let approvedId: string | null = null;
  let approvalAt = -1;
  let latestAt = -1;
  messages.forEach((m, i) => {
    if (m.kind === "sketch") latestAt = i;
    if (m.kind === "sketch_approval" && m.approvesMessageId && versionOf.has(m.approvesMessageId)) {
      approvedId = m.approvesMessageId;
      approvalAt = i;
    }
  });
  const maxVersion = sketches.reduce((n, m) => Math.max(n, m.sketchVersion ?? 0), 0);
  return {
    sketchIds: sketches.map((m) => m.id),
    latestSketchId: sketches.length ? sketches[sketches.length - 1].id : null,
    approvedId,
    approvedVersion: approvedId ? versionOf.get(approvedId) ?? null : null,
    nextVersion: maxVersion + 1,
    latestIsNewer: latestAt > approvalAt,
  };
}

export type SketchStatus = "approved" | "awaiting" | "superseded";

export function sketchStatus(id: string, s: SketchState): SketchStatus {
  if (id === s.approvedId) return "approved";
  // The latest version waits for an answer unless an approval came after it
  if (id === s.latestSketchId && s.latestIsNewer) return "awaiting";
  return "superseded";
}
