export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;
const USERNAME_PATTERN = /^[a-z0-9._]+$/;

export type UsernameProblem = "invalid" | "short";

/** What the field keeps from what was typed: no leading @, lower case, no spaces. */
export function normalizeUsernameInput(value: string) {
  return value.replace(/^@+/, "").replace(/\s/g, "").toLowerCase();
}

export function usernameProblem(value: string): UsernameProblem | null {
  if (value.length < USERNAME_MIN_LENGTH) return "short";
  if (!USERNAME_PATTERN.test(value)) return "invalid";
  return null;
}

/** A starting @ from the name: lower case, no accents, other characters become dots. */
export function suggestUsername(name: string) {
  const base = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, USERNAME_MAX_LENGTH);
  return base.length >= USERNAME_MIN_LENGTH ? base : "";
}

export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
