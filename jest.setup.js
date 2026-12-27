// Optional: configure or set up a testing framework before each test.
// If you delete this file, remove `setupFilesAfterEnv` from `jest.config.js`

import '@testing-library/jest-dom';

// Mock DOM APIs
class MockElement {
  hasPointerCapture() { return false; }
}

global.Element = MockElement;
global.Element.prototype.hasPointerCapture = () => false;

// Mock ResizeObserver
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Mock next/router
jest.mock('next/navigation', () => ({
  useRouter() {
    return {
      push: jest.fn(),
      back: jest.fn(),
      forward: jest.fn(),
      refresh: jest.fn(),
      replace: jest.fn(),
      prefetch: jest.fn(),
      pathname: '',
      route: '',
      asPath: '',
      query: {},
    };
  },
  usePathname() {
    return '';
  },
  useSearchParams: () => new URLSearchParams(),
}));

// Mock antd's ConfigProvider
jest.mock('antd', () => {
  const antd = jest.requireActual('antd');
  
  return {
    ...antd,
    ConfigProvider: ({ children }) => children,
  };
});