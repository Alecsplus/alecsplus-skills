/** `items`, in their order, each once: of those that are the same by `same(one, other)`, the first. */
export const distinct = (items, same) => items.filter((item, index) => items.findIndex((other) => same(item, other)) === index);
