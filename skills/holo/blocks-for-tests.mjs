// What the tests of a page of more blocks share, in more than one of their files.
import { titled } from './texts-for-tests.mjs';

/** The lines of a flowchart block along TB titled `title`, of the lines `lines`. */
export const titledFlowchart = (title, ...lines) => titled(title, 'flowchart TB', ...lines);

/** Where the box of a thing or of a block ends down the page. */
export const bottom = ({ y, height }) => y + height;


/** What a drawing says of the block `quanto aspetti` when the blocks before it push it down. */
export const ASPETTI_MOVED = 'moved: quanto aspetti, in a provisional place so the blocks before it have room';
