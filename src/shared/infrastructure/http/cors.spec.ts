import { describe, expect, it } from 'vitest';
import { isAllowedOrigin } from './cors.js';

const LIST = ['http://localhost:4200', 'https://www.trebolroses.com/'];

describe('isAllowedOrigin', () => {
  it('permite peticiones sin Origin (curl, Postman)', () => {
    expect(isAllowedOrigin(undefined, LIST, false)).toBe(true);
  });

  it('permite los orígenes de CORS_ORIGINS aunque tengan / final o mayúsculas', () => {
    expect(isAllowedOrigin('https://www.trebolroses.com', LIST, false)).toBe(true);
    expect(isAllowedOrigin('HTTP://LOCALHOST:4200', LIST, false)).toBe(true);
  });

  it.each([
    'http://127.0.0.1:4200',
    'http://localhost:4300',
    'http://[::1]:4201',
    'http://192.168.1.50:4200',
    'http://10.0.0.8:4201',
    'http://172.20.1.2:4200',
  ])('en desarrollo permite %s (esta máquina o red local)', (origin) => {
    expect(isAllowedOrigin(origin, LIST, true)).toBe(true);
  });

  it.each([
    'https://evil.com',
    'http://localhost.evil.com',
    'http://192.168.1.50.evil.com',
    'http://172.32.0.1:4200',
    'null',
  ])('en desarrollo rechaza %s', (origin) => {
    expect(isAllowedOrigin(origin, LIST, true)).toBe(false);
  });

  it('en producción solo permite la lista', () => {
    expect(isAllowedOrigin('http://127.0.0.1:4200', LIST, false)).toBe(false);
    expect(isAllowedOrigin('http://192.168.1.50:4200', LIST, false)).toBe(false);
  });
});
