// Production server (Docker CMD): adapter-node's handler behind a plain HTTP server that tells it
// which origin the browser used (see origin.ts). Replaces `node build`, whose origin is fixed at build time.
//   node --experimental-strip-types scripts/serve.ts
import http from 'node:http';
import { appOrigin, requestOrigin } from './origin.ts';

const fixed = appOrigin(process.env);
// Internal names, overwritten on every request, so clients cannot set them
process.env.PROTOCOL_HEADER = 'x-gardenplaner-proto';
process.env.HOST_HEADER = 'x-gardenplaner-host';
// @ts-expect-error build output has no types
const { handler } = await import('../build/handler.js');

const server = http.createServer((req, res) => {
	const o = requestOrigin(req.headers, fixed);
	req.headers['x-gardenplaner-proto'] = o.proto;
	req.headers['x-gardenplaner-host'] = o.host;
	handler(req, res, () => {
		res.statusCode = 404;
		res.end();
	});
});

const port = Number(process.env.PORT || 3000);
server.listen(port, process.env.HOST || '0.0.0.0', () => console.log(`Listening on port ${port}${fixed ? ` (ORIGIN ${fixed})` : ''}`));

// Same shutdown as adapter-node: close the server, then `sveltekit:shutdown` closes the DB pool (bug-fix-003)
let stopping = false;
for (const sig of ['SIGTERM', 'SIGINT'] as const) {
	process.on(sig, () => {
		if (stopping) return;
		stopping = true;
		server.closeIdleConnections();
		server.close(() => process.emit('sveltekit:shutdown' as 'exit', sig as unknown as number));
		setTimeout(() => server.closeAllConnections(), 10_000).unref();
	});
}
