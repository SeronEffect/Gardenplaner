import { describe, expect, it } from 'vitest';
import { appOrigin, requestOrigin } from './origin.ts';

describe('appOrigin', () => {
	it('is undefined when ORIGIN is not set', () => {
		expect(appOrigin({})).toBeUndefined();
		expect(appOrigin({ ORIGIN: ' ' })).toBeUndefined();
	});

	it('normalises a trailing slash', () => {
		expect(appOrigin({ ORIGIN: 'https://garten.example.de/' })).toBe('https://garten.example.de');
	});

	it('rejects values that are not a bare http(s) origin', () => {
		expect(() => appOrigin({ ORIGIN: 'localhost:3000' })).toThrow(/ORIGIN/);
		expect(() => appOrigin({ ORIGIN: 'http://localhost:3000/app' })).toThrow(/ORIGIN/);
	});
});

// bug-fix-002: without this adapter-node assumes https and rejects form posts over plain http
describe('requestOrigin', () => {
	it('uses plain http and the Host header without a proxy', () => {
		expect(requestOrigin({ host: '192.168.1.20:3000' }, undefined)).toEqual({ proto: 'http', host: '192.168.1.20:3000' });
	});

	it('follows X-Forwarded-Proto from a reverse proxy', () => {
		expect(requestOrigin({ host: 'garten.example.de', 'x-forwarded-proto': 'https' }, undefined)).toEqual({
			proto: 'https',
			host: 'garten.example.de'
		});
		expect(requestOrigin({ host: 'a', 'x-forwarded-proto': 'https, http' }, undefined).proto).toBe('https');
	});

	it('ignores nonsense in X-Forwarded-Proto', () => {
		expect(requestOrigin({ host: 'a', 'x-forwarded-proto': 'evil://x' }, undefined).proto).toBe('http');
	});

	it('a fixed ORIGIN wins over the headers', () => {
		expect(requestOrigin({ host: 'internal:3000', 'x-forwarded-proto': 'http' }, 'https://garten.example.de')).toEqual({
			proto: 'https',
			host: 'garten.example.de'
		});
	});
});
