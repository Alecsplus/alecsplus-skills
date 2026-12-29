// The chain of a first drawing: which things the column of layout.mjs goes down through, in order. Only the arrows are looked at,
// as links between names, and the fences around each name: where a thing stands, and how big it is, layout.mjs says after.

/** The shortest roads along `links` from `start`, by the thing each one reaches: the names it goes through, `start` first. */
function roadsFrom(start, links) {
  const roads = new Map([[start, [start]]]);
  // A Map being walked gives also what is added to it meanwhile, so the nearest things come first.
  for (const [at, road] of roads) {
    links.filter(({ from, to }) => from === at && !roads.has(to)).forEach(({ to }) => roads.set(to, [...road, to]));
  }
  return roads;
}

/** The chain stopped where it would go back into a fence it has left: a fence is one rectangle. */
function withoutReturn(chain, fencesAround) {
  const left = new Set();
  let end = chain.length;
  chain.reduce((before, name, index) => {
    const around = fencesAround(name);
    before.filter((fence) => !around.includes(fence)).forEach((fence) => left.add(fence));
    if (end === chain.length && around.some((fence) => left.has(fence))) end = index;
    return around;
  }, []);
  return chain.slice(0, end);
}

/**
 * The names of the chain the `links` (`{ from, to }`) make: from the first that starts or ends on a thing that `walks`, that is that
 * can stand in the column, the longest of the shortest roads, the first in the `order` of the text among equals, stopped where it would
 * go back into a fence it has left (`fencesAround` gives those around a name). Empty when no link has a thing that walks.
 */
export function chainOf({ links, walks, order, fencesAround }) {
  const start = links.map(({ from, to }) => [from, to].find(walks)).find(Boolean);
  const roads = start === undefined ? [[]] : [...roadsFrom(start, links.filter(({ to }) => walks(to))).values()];
  const [longest] = roads.sort((one, other) => other.length - one.length || order.get(one.at(-1)) - order.get(other.at(-1)));
  return withoutReturn(longest, fencesAround);
}
