// Mock browser globals
if (typeof window !== 'undefined') {
  global.window = window;
  global.document = window.document;
  global.navigator = window.navigator;
}

// Mock any global browser APIs your tests might use
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
});
