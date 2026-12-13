import { describe, expect, it } from "vitest";
import { formatUserName, toAppUser } from "./auth-session";

type UserArg = Parameters<typeof toAppUser>[0];

function asUser(value: unknown): UserArg {
  return value as UserArg;
}

describe("formatUserName", () => {
  it("убирает лишние пробелы, сохраняя регистр", () => {
    expect(formatUserName("  Аня   Иванова ")).toBe("Аня Иванова");
  });
});

describe("toAppUser", () => {
  it("берёт отображаемое имя из user_metadata.display_name", () => {
    expect(
      toAppUser(asUser({ id: "u1", email: "a@b.c", user_metadata: { display_name: "  Аня " } })),
    ).toEqual({ id: "u1", email: "a@b.c", name: "Аня" });
  });

  it("без имени подставляет почту", () => {
    expect(toAppUser(asUser({ id: "u1", email: "a@b.c", user_metadata: {} }))).toEqual({
      id: "u1",
      email: "a@b.c",
      name: "a@b.c",
    });
  });

  it("null даёт null", () => {
    expect(toAppUser(null)).toBeNull();
  });
});
