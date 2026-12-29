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
 * `meetings` are the links between a row of fences and what its fences share, `[from, to]`: both stand in the column, whatever they
 * are, and the chain goes through as many as it can before it takes the longest road, starting at one of them when that takes in more.
 */
export function chainOf({ links, meetings, walks, order, fencesAround }) {
  const meet = new Set(meetings.flat());
  const canStand = (name) => walks(name) || meet.has(name);
  const walked = links.filter(({ to }) => canStand(to));
  const goingOn = (chain) => {
    const roads = roadsFrom(chain.at(-1), walked.filter(({ to }) => !chain.includes(to)));
    const [nearest] = meetings.filter(([from, to]) => roads.has(from) && !chain.includes(to) && !roads.get(from).includes(to))
      .map(([from, to]) => [...roads.get(from), to]).sort((one, other) => one.length - other.length);
    const [longest] = [...roads.values()].sort((one, other) => other.length - one.length || order.get(one.at(-1)) - order.get(other.at(-1)));
    return nearest === undefined ? [...chain, ...longest.slice(1)] : goingOn([...chain, ...nearest.slice(1)]);
  };
  const first = links.map(({ from, to }) => [from, to].find(canStand)).filter(Boolean).slice(0, 1);
  const chains = [...new Set([...first, ...meetings.map(([from]) => from)])].map((start) => withoutReturn(goingOn([start]), fencesAround));
  const meetingsIn = (chain) => meetings.filter(([from, to]) => chain.includes(from) && chain[chain.indexOf(from) + 1] === to).length;
  return chains.reduce((best, chain) => (meetingsIn(chain) > meetingsIn(best) ? chain : best), chains[0] ?? []);
}
