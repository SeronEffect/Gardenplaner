import { describe, expect, it } from 'vitest';
import { appAddress } from './app-address.ts';

describe('appAddress', () => {
	it.each([
		['http://192.168.178.20:3000', 'http://192.168.178.20:3000'],
		['192.168.178.20:3000/garten', 'http://192.168.178.20:3000'],
		['http://10.0.0.5', 'http://10.0.0.5'],
		['http://172.31.0.1', 'http://172.31.0.1'],
		['http://100.101.1.2:3000', 'http://100.101.1.2:3000'],
		['http://node01:3000', 'http://node01:3000'],
		['http://node01.fritz.box', 'http://node01.fritz.box'],
		['http://[fd00::5]:3000', 'http://[fd00::5]:3000'],
		['https://garten.example.de/', 'https://garten.example.de']
	])('%s → %s', (input, origin) => expect(appAddress(input)).toEqual({ origin }));

	it.each(['http://garten.example.de', 'http://8.8.8.8', 'http://172.32.0.1', 'http://100.128.0.1', 'http://10.example.de', 'http://[2001:db8::1]', 'http://localhost:3000', 'http://127.0.0.1:3000', 'ftp://192.168.1.1', '', 'http://'])(
		'%s is refused',
		(input) => expect(appAddress(input)).toHaveProperty('error')
	);
});
