/**
 * Test helpers for design-system components (jsdom). Not part of the public `@/ui` API.
 */
import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement } from 'react';

import { TooltipProvider } from './primitives/tooltip';

class ResizeObserverStub implements ResizeObserver {
  observe(): void {
    // jsdom has no layout; nothing to observe.
  }
  unobserve(): void {
    // See observe().
  }
  disconnect(): void {
    // See observe().
  }
}

/** jsdom lacks a few layout APIs that Radix (floating content) and cmdk (scrolling) call. */
export function installDomShims(): void {
  globalThis.ResizeObserver = ResizeObserverStub;
  Element.prototype.scrollIntoView = () => undefined;
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
}

/** Render inside the providers primitives expect (`TooltipProvider`). */
export function renderWithUi(ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) {
  return render(ui, { ...options, wrapper: TooltipProvider });
}
