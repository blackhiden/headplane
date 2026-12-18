import { describe, expect, test } from "vitest";

import {
  GROUP_NAME_RULE,
  MAX_GROUP_LENGTH,
  MAX_NOTE_LENGTH,
  NOTE_RULE,
  isValidGroupName,
  normalizeAnnotationInput,
} from "~/utils/annotations";

describe("isValidGroupName", () => {
  test("accepts plain and multi-word group names", () => {
    expect(isValidGroupName("Office")).toBe(true);
    expect(isValidGroupName("Personal Server")).toBe(true);
    expect(isValidGroupName("a".repeat(MAX_GROUP_LENGTH))).toBe(true);
  });

  test("rejects empty, overly long and control-character names", () => {
    expect(isValidGroupName("   ")).toBe(false);
    expect(isValidGroupName("a".repeat(MAX_GROUP_LENGTH + 1))).toBe(false);
    expect(isValidGroupName("Office\nServers")).toBe(false);
  });
});

describe("normalizeAnnotationInput", () => {
  test("trims, drops empty entries and deduplicates groups", () => {
    expect(
      normalizeAnnotationInput([" Office ", "Office", "", "Personal Server"], " Note "),
    ).toEqual({
      ok: true,
      annotation: { groups: ["Office", "Personal Server"], note: "Note" },
    });
  });

  test("stores an empty note as null", () => {
    expect(normalizeAnnotationInput([], "  \n  ")).toEqual({
      ok: true,
      annotation: { groups: [], note: null },
    });
  });

  test("rejects an invalid group name and an overlong note", () => {
    expect(normalizeAnnotationInput(["Office", "bad\nname"], "")).toEqual({
      ok: false,
      error: GROUP_NAME_RULE,
    });
    expect(normalizeAnnotationInput([], "x".repeat(MAX_NOTE_LENGTH + 1))).toEqual({
      ok: false,
      error: NOTE_RULE,
    });
  });
});
