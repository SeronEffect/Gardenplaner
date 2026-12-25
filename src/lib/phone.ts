import { MediaQuery } from 'svelte/reactivity';

/** Phone layout, same width as .phone-only/.desktop-only in app.css. Server renders the desktop version. */
export const phone = new MediaQuery('max-width: 800px');
