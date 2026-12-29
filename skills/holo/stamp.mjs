// The stamp of a holo: what says which text a drawing is of, read from the imprint of what of the text is drawn (`drawn`,
// zone.mjs), so the same text gives the same stamp and a changed one another. Its four characters are a line of the text,
// for whoever opens it, and stand in the round stamp of the drawing (signature.mjs); the <metadata> of the SVG holds the
// whole imprint, for Claude, which reads it without opening the image.
import { escapeXml } from './xml.mjs';

const CODE_LENGTH = 4;

export const stampCode = (drawn) => drawn.slice(0, CODE_LENGTH);

/** The line that says the stamp of the imprint `drawn`. */
export const stampSaid = (drawn) => `stamp ${stampCode(drawn)}`;

/** The form of the line `stampSaid` gives, as the source of a RegExp. */
export const STAMP_FORM = `stamp [0-9a-f]{${CODE_LENGTH}}`;

/** The element of an SVG that says it is drawn from the text named `textName` whose imprint is `drawn`. */
export const stampMetadata = ({ textName, drawn }) => `<metadata>${escapeXml(JSON.stringify({ text: textName, drawn }))}</metadata>`;

/** Whether the SVG `svg` holds the stamp of the text `signed`, `{ textName, drawn }`. */
export const isStamped = (svg, signed) => svg.includes(stampMetadata(signed));
