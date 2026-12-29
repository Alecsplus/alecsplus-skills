// The legend of a page of more blocks: the entries of the legends of all its blocks, wherever they are written, in one legend above the name of
// the first block, in the order of the text; one written alike in two blocks, words and colour, is drawn once. It is drawn, saved, placed again
// and moved as a block of its own, first and with no title, a flowchart of entries alone; its line in the positions carries no `block`.
// A legend the drawing before had stays where it stood, in the block that had it when it was drawn before pages had a legend of their own, or
// when its block was alone on its page: an entry new to a saved drawing joins the legend there is.
import { flowchartDrawer } from './flowchart.mjs';
import { legendHeight } from './holo.mjs';
import { bounds } from './thing-room.mjs';

/** The block of the legend of a page of more blocks, before it has any entry: what blocks.mjs needs of a block. */
export const LEGEND_BLOCK = { isLegend: true, said: 'the legend', drawer: flowchartDrawer, diagram: { things: [], arrows: [] }, names: [], titleRoom: 0 };

const entriesOf = ({ drawer, diagram }) => drawer.legend?.entries(diagram) ?? [];
// The legends a block has in the drawing before, `own` what that says of it.
const legendsSaved = ({ drawer }, own) => (own === undefined || drawer.legend === undefined ? [] : drawer.legend.saved(own.positions));
// A block that says nothing but entries is itself a legend, with its name: without them its name would stand over nothing.
const saysOnlyEntries = (block) => entriesOf(block).length > 0 && entriesOf(block).length === block.names.length;
const isWrittenAs = (one) => (other) => one.text === other.text && one.style.fill === other.style.fill;

/** The box these `legends` of the drawing before took. */
const boxSaved = (legends) => bounds(legends.map(({ names, x, y, width }) => ({ x, y, width, height: legendHeight(names.length) })));

/**
 * Each entry of the legends of the `blocks`, in the order of the text, with the index of the block whose legend draws it, `{ entry, holder }`:
 * the one that has it in the drawing before (`saved`, by block), else its own block when that says nothing else, else the first with a legend
 * in the drawing before, its own first, then the page's; with none, the page's. `isSettled` says which are of the first two.
 */
function entriesHeld(blocks, saved) {
  const [ofPage] = blocks.keys();
  const namesSaved = blocks.map((block, index) => legendsSaved(block, saved?.[index]).flatMap(({ names }) => names));
  const withLegend = [...blocks.keys()].filter((index) => namesSaved[index].length > 0);
  return blocks.flatMap((block, own) => entriesOf(block).map((entry) => {
    const had = withLegend.find((index) => namesSaved[index].includes(entry.name));
    const settled = had ?? (saysOnlyEntries(block) ? own : undefined);
    const joined = withLegend.includes(own) ? own : withLegend[0] ?? ofPage;
    return { entry, holder: settled ?? joined, isSettled: settled !== undefined };
  }));
}

/**
 * The `blocks` of a page of more, `LEGEND_BLOCK` first, and what the drawing before says of each (`saved`, undefined at a first drawing), with
 * each entry in the legend that draws it: `{ page, saved, drawnAs }`, the page without the block of the legend when it has no entry, and `drawnAs`, by the name of
 * each entry of the text, `{ whole, index }`, the name of the entry drawn for it, itself or the one written alike, and the block that has it.
 */
export function withLegendApart(blocks, saved) {
  const held = entriesHeld(blocks, saved);
  // Of the entries written alike, those that have their legend are drawn; with none, the first.
  const drawnFor = (one) => {
    const alike = held.filter(({ entry }) => isWrittenAs(one.entry)(entry));
    return one.isSettled ? one : alike.find(({ isSettled }) => isSettled) ?? alike[0];
  };
  const drawn = held.filter((one) => drawnFor(one) === one);
  const heldBy = (index) => drawn.filter(({ holder }) => holder === index).map(({ entry }) => entry);
  const onPage = [...blocks.keys()].filter((index) => !blocks[index].isLegend || heldBy(index).length > 0);
  const withEntries = (block, index) => (block.drawer.legend === undefined ? block : { ...block, diagram: block.drawer.legend.holding(block.diagram, heldBy(index)) });
  // The page saves no line of where its legend stood, as it does for a block: its box is the legend's.
  const withPlace = (block, own) => (block.isLegend && own !== undefined ? { ...own, place: boxSaved(legendsSaved(block, own)) } : own);
  return {
    page: onPage.map((index) => withEntries(blocks[index], index)),
    saved: saved && onPage.map((index) => withPlace(blocks[index], saved[index])),
    drawnAs: new Map(held.map((one) => { const { entry, holder } = drawnFor(one); return [one.entry.name, { whole: entry.name, index: onPage.indexOf(holder) }]; })),
  };
}
