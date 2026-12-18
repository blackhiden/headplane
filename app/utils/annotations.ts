export interface ResourceAnnotation {
  groups: string[];
  note: string | null;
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
