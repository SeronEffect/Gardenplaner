// Open-Meteo stand-in for the E2E stack (docker-compose.e2e.yml): forecast lows from GARDEN_TODAY on,
// with one frost night (−1.5 °C) the day after tomorrow. Every other night is mild.
import { createServer } from 'node:http';

const today = process.env.GARDEN_TODAY ?? '2027-05-12';
/** @param {number} i */
const day = (i) => new Date(Date.parse(`${today}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10);

createServer((req, res) => {
	const url = new URL(req.url ?? '/', 'http://stub');
	// Wikimedia picture lookup (WIKIMEDIA_API_URL): no article has a picture
	if (url.pathname === '/w/api.php') {
		res.writeHead(200, { 'content-type': 'application/json' }).end('{}');
		return;
	}
	if (url.pathname !== '/v1/forecast') {
		res.writeHead(404).end();
		return;
	}
	const n = Number(url.searchParams.get('forecast_days') ?? 4);
	const time = Array.from({ length: n }, (_, i) => day(i));
	const temperature_2m_min = time.map((_, i) => (i === 2 ? -1.5 : 9));
	res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ daily: { time, temperature_2m_min } }));
}).listen(Number(process.env.PORT ?? 8080), () => console.log('Open-Meteo-Stub bereit'));
