import { timingSafeEqual } from "node:crypto";

/**
 * Compares the configured status page token with the token from the URL in
 * constant time. A missing or empty expected token never matches, so an
 * unconfigured status page cannot be reached by guessing an empty path.
 */
export function isStatusTokenValid(
  expected: string | undefined,
  provided: string | undefined,
): boolean {
  if (!expected || !provided) {
    return false;
  }

  const expectedBytes = Buffer.from(expected);
  const providedBytes = Buffer.from(provided);
  if (expectedBytes.length !== providedBytes.length) {
    return false;
  }

  return timingSafeEqual(expectedBytes, providedBytes);
}
