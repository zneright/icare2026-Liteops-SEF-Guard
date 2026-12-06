import "@testing-library/jest-dom";

// Polyfill ResizeObserver for Recharts ResponsiveContainer in jsdom
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver = ResizeObserverStub;

// Steps are lazy-loaded (React.lazy); the first dynamic import of a chunk is slow under jsdom.
import { configure } from "@testing-library/react";
configure({ asyncUtilTimeout: 6000 });
