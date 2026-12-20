import { describe, expect, test } from "vitest";

import {
  GROUP_NAME_RULE,
  MAX_GROUP_LENGTH,
  MAX_NOTE_LENGTH,
  NOTE_RULE,
  isValidGroupName,
  normalizeAnnotationInput,
  resolveHeadscaleUser,
  resolveMachineAnnotation,
} from "~/utils/annotations";

describe("resolveHeadscaleUser", () => {
  const user = { id: "1", name: "old", createdAt: "2026-01-01T00:00:00Z" };

  test("uses the latest Headscale user and applies local overrides", () => {
    expect(
      resolveHeadscaleUser(
        user,
        { ...user, name: "new", displayName: "Headscale Name" },
        {
          groups: [],
          note: null,
          displayName: "Local Name",
          email: "local@example.com",
        },
      ),
    ).toMatchObject({
      name: "new",
      displayName: "Local Name",
      email: "local@example.com",
    });
  });

  test("falls back to the node's owner when the user is missing from the latest list", () => {
    expect(resolveHeadscaleUser(user, undefined, undefined)).toBe(user);
  });
});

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

describe("resolveMachineAnnotation", () => {
  test("inherits the owner's groups while the machine has none", () => {
    expect(resolveMachineAnnotation({ groups: [], note: "Own note" }, ["Office"])).toEqual({
      groups: ["Office"],
      note: "Own note",
    });
    expect(resolveMachineAnnotation(undefined, ["Office", "Personal Server"])).toEqual({
      groups: ["Office", "Personal Server"],
      note: null,
    });
  });

  test("keeps the machine's own groups over the owner's", () => {
    expect(resolveMachineAnnotation({ groups: ["Home"], note: null }, ["Office"])).toEqual({
      groups: ["Home"],
      note: null,
    });
  });

  test("leaves the machine alone when the owner has no groups", () => {
    expect(resolveMachineAnnotation({ groups: [], note: "Note" }, undefined)).toEqual({
      groups: [],
      note: "Note",
    });
    expect(resolveMachineAnnotation(undefined, [])).toBeUndefined();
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
