/**
 * Window events an app's router fires so components that read the URL themselves
 * (`useNestedPages`) follow it: `LOCATION_CHANGED` after the app changes the URL, `PATH_CHANGED`
 * after a section changes its own sub-page in place.
 */
export const LOCATION_CHANGED = "hsulab:location";
export const PATH_CHANGED = "hsulab:path";
