import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Remove each test's rendered page before the next test starts.
afterEach(cleanup);
