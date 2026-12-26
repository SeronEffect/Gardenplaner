/**
 * Interface between server and Android app (android/…/Server.kt). Raise API_LEVEL with every change the app has to
 * know about; the older side then shows "please update". Raise MIN_APP_LEVEL only when older apps really break.
 */
export const API_LEVEL = 1;
export const MIN_APP_LEVEL = 1;
/** Part of the app's user agent */
export const APP_USER_AGENT = 'GardenplanerApp/';
