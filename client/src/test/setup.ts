import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Testing Library unmounts after each test by itself only with Vitest
// globals, which this project does not use
afterEach(() => {
  cleanup()
})

// jsdom has no matchMedia. useIsMobile and responsive components call it.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
})

// jsdom has no ResizeObserver. cmdk, in the popovers' lists, measures them
// with it.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.ResizeObserver = ResizeObserverStub

// jsdom has no scrollIntoView. cmdk scrolls the selected item into view.
Element.prototype.scrollIntoView = function scrollIntoView() {}
