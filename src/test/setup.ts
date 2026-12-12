import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Каждый тест начинается с чистого хранилища и размонтированного дерева:
// данные приложения живут в localStorage, поэтому изоляция обязательна.
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});
