// Looks up plant pictures by hand; the app does it by itself after setup, start and import.
// Usage: pnpm images:fetch [--force]   (needs DATABASE_URL, e.g. via .env; --force replaces existing pictures)
import { client } from '../src/lib/server/db/index.ts';
import { fetchImages } from '../src/lib/server/images.ts';

fetchImages(process.argv.includes('--force')).finally(() => client.end());
