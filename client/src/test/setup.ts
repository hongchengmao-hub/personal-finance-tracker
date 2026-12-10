// Runs before every test file: adds DOM matchers like toBeInTheDocument().
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// jsdom (the fake browser tests run in) has <dialog> but not its showModal() and
// close() methods. These stand-ins just toggle the `open` attribute, which is enough
// for tests to find what's inside. Real browsers use their own.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}

// jsdom doesn't measure layout, so it has no ResizeObserver. Recharts uses one to size
// its charts; this stand-in does nothing (charts render at 0 size in tests, which is
// fine: tests check the text and tables, not the drawing).
if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
