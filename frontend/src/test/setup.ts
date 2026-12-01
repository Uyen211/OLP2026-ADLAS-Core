// SPDX-License-Identifier: MIT
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// jsdom does not implement SVGPathElement.getTotalLength (used by rough-notation)
if (typeof SVGElement !== "undefined" && !("getTotalLength" in SVGElement.prototype)) {
  Object.defineProperty(SVGElement.prototype, "getTotalLength", {
    configurable: true,
    value: () => 100,
  });
}

afterEach(() => cleanup());
