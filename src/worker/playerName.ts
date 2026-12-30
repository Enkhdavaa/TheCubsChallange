export const MIN_NAME_LENGTH = 2;
export const MAX_NAME_LENGTH = 16;

// Letters of any language, digits and a little punctuation
const allowed = /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .'’_-]*$/u;

// The name as it's shown, or null when it can't be used
export function cleanName(input: unknown): string | null {
  if (typeof input !== "string") {
    return null;
  }
  const name = input.normalize("NFC").trim().replace(/\s+/g, " ");
  const length = [...name].length;
  return length >= MIN_NAME_LENGTH && length <= MAX_NAME_LENGTH &&
      allowed.test(name)
    ? name
    : null;
}

// Names that look the same count as the same
export function getNameKey(name: string) {
  return name.normalize("NFKC").toLowerCase();
}
