// What the tests of the zone of holo share: they write it apart from zone.mjs, so that a zone that changed is seen.
import { createHash } from 'node:crypto';

/** The first line of the zone. */
export const OPENING = '<!-- holo: written by draw.mjs, do not edit';

/** The imprint the zone keeps of `text`. */
export const sha256 = (text) => createHash('sha256').update(text).digest('hex');
