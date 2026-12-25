import { describe, it, expect } from 'vitest';
import { errorMessage, parseBlobError } from '../api/client';

const failedWith = (data, status = 429) => ({ response: { status, data } });

describe('parseBlobError', () => {
  it("reads the server's message out of a JSON Blob", async () => {
    const err = failedWith(new Blob([JSON.stringify({ error: 'Too many requests' })], { type: 'application/json' }));
    expect(errorMessage(await parseBlobError(err))).toBe('Too many requests');
  });

  it('falls back to the generic message when the Blob is not JSON', async () => {
    const err = failedWith(new Blob(['<html>Bad gateway</html>'], { type: 'text/html' }), 502);
    expect(errorMessage(await parseBlobError(err))).toBe('Something went wrong.');
  });

  it('leaves an error whose data is already an object unchanged', async () => {
    const data = { error: 'Application not found' };
    const err = failedWith(data, 404);
    const result = await parseBlobError(err);
    expect(result.response.data).toBe(data);
    expect(errorMessage(result)).toBe('Application not found');
  });

  it('passes through an error with no response', async () => {
    const err = { code: 'ECONNABORTED' };
    expect(errorMessage(await parseBlobError(err))).toBe('The server took too long to respond.');
  });
});
