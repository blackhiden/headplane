import type { User } from "~/types";

export interface ResourceAnnotation {
  groups: string[];
  note: string | null;
  // Headplane-local overrides for Headscale users. Machines leave these unset.
  displayName?: string | null;
  email?: string | null;
}

// A machine's own groups override its owner's. While it has none, it inherits
// the owning Headscale user's custom groups and keeps its own note.
export function resolveMachineAnnotation(
  annotation: ResourceAnnotation | undefined,
  ownerGroups: readonly string[] | undefined,
): ResourceAnnotation | undefined {
  if (annotation && annotation.groups.length > 0) {
    return annotation;
  }

  if (!ownerGroups || ownerGroups.length === 0) {
    return annotation;
  }

  return {
    groups: [...ownerGroups],
    note: annotation?.note ?? null,
  };
}

export function resolveHeadscaleUser(
  user: User,
  latest: User | undefined,
  annotation: ResourceAnnotation | undefined,
): User {
  const base = latest ?? user;
  if (!annotation || (annotation.displayName == null && annotation.email == null)) {
    return base;
  }

  return {
    ...base,
    displayName: annotation.displayName ?? base.displayName,
    email: annotation.email ?? base.email,
  };
}

export const MAX_GROUP_LENGTH = 40;
export const MAX_NOTE_LENGTH = 1000;

export const GROUP_NAME_RULE = `Group names must be 1-${MAX_GROUP_LENGTH} characters and can't contain control characters.`;
export const NOTE_RULE = `Notes can be at most ${MAX_NOTE_LENGTH} characters.`;

function hasControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function isValidGroupName(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= MAX_GROUP_LENGTH && !hasControlCharacter(trimmed);
}

export function normalizeAnnotationInput(
  groups: string[],
  note: string,
): { ok: true; annotation: ResourceAnnotation } | { ok: false; error: string } {
  const normalizedGroups: string[] = [];
  const seen = new Set<string>();

  for (const rawGroup of groups) {
    const group = rawGroup.trim();
    if (group === "" || seen.has(group)) {
      continue;
    }
    if (!isValidGroupName(group)) {
      return { ok: false, error: GROUP_NAME_RULE };
    }
    seen.add(group);
    normalizedGroups.push(group);
  }

  const trimmedNote = note.trim();
  if (trimmedNote.length > MAX_NOTE_LENGTH) {
    return { ok: false, error: NOTE_RULE };
  }

  return {
    ok: true,
    annotation: {
      groups: normalizedGroups,
      note: trimmedNote === "" ? null : trimmedNote,
    },
  };
}
