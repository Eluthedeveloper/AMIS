import { beforeEach, describe, expect, it } from 'vitest';
import { clearAccessToken, getAccessToken, setAccessToken } from './api';

describe('access token storage', () => {
  beforeEach(() => {
    clearAccessToken();
    localStorage.clear();
  });

  it('keeps the access token in memory only', () => {
    setAccessToken('access-token-1');
    expect(getAccessToken()).toBe('access-token-1');
    expect(localStorage.getItem('bva_access_token')).toBeNull();
  });

  it('clears the access token', () => {
    setAccessToken('access-token-1');
    clearAccessToken();
    expect(getAccessToken()).toBeNull();
  });
});
