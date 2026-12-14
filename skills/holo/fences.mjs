/**
 * The fences around a thing, the innermost first, as the text puts it: `fenceOf(name)` is the name of the fence the text
 * puts a thing in (null or undefined: none), and the fences of that fence follow, to the outermost.
 */
export function fencesAround(name, fenceOf) {
  const fence = fenceOf(name) ?? null;
  return fence === null ? [] : [fence, ...fencesAround(fence, fenceOf)];
}
