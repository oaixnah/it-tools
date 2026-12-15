import {
  expect as baseExpect,
  test,
  type ExpectMatcherState,
  type Locator,
  type Page,
} from "@playwright/test";

export { test };
export type { Locator, Page };

export async function getFieldValue(locator: Locator): Promise<string> {
  return locator.evaluate((element) => {
    if (
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement ||
      element instanceof HTMLSelectElement
    ) {
      return element.value;
    }
    const content = element.matches(".cm-content")
      ? element
      : element.querySelector(".cm-content");
    if (content) {
      return Array.from(content.querySelectorAll(".cm-line"))
        .map((line) => {
          const clone = line.cloneNode(true);
          if (clone instanceof Element) {
            clone
              .querySelectorAll(".cm-placeholder")
              .forEach((placeholder) => placeholder.remove());
          }
          return clone.textContent ?? "";
        })
        .join("\n");
    }
    return element.textContent ?? "";
  });
}

function matchesExpected(actual: string, expected: string | RegExp): boolean {
  return typeof expected === "string"
    ? actual === expected
    : new RegExp(expected.source, expected.flags).test(actual);
}

export const expect = baseExpect.extend({
  async toHaveFieldValue(
    this: ExpectMatcherState,
    locator: Locator,
    expected: string | RegExp,
  ) {
    const timeout = this.timeout > 0 ? this.timeout : 5_000;
    const deadline = Date.now() + timeout;
    let actual: string | undefined;
    let readError: unknown;
    let pass = false;

    for (;;) {
      try {
        actual = await getFieldValue(locator);
        readError = undefined;
        pass = matchesExpected(actual, expected);
      } catch (error) {
        readError = error;
        actual = undefined;
        pass = false;
      }
      const assertionSatisfied =
        actual !== undefined && (this.isNot ? !pass : pass);
      if (assertionSatisfied || Date.now() >= deadline) {
        const effectivePass =
          actual !== undefined ? pass : this.isNot ? true : false;
        return {
          name: "toHaveFieldValue",
          pass: effectivePass,
          message: () =>
            readError
              ? `toHaveFieldValue failed to read the field: ${String(readError)}`
              : `${this.utils.matcherHint(
                  "toHaveFieldValue",
                  undefined,
                  undefined,
                  { isNot: this.isNot },
                )}\n\nExpected${this.isNot ? " not" : ""}: ${this.utils.printExpected(expected)}\nReceived: ${this.utils.printReceived(actual)}`,
        };
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  },
});

declare global {
  namespace PlaywrightTest {
    interface Matchers<R, T = unknown> {
      toHaveFieldValue(expected: string | RegExp): Promise<void>;
    }
  }
}
