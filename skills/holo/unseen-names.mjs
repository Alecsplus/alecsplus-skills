// What the command says of the name of a block, the title its frontmatter gives, where Mermaid does not show it: holo writes it above
// every block of a page of more, and whoever pastes one block on mermaid.live would find it gone. Each is the `unseenNameSaid` of a
// drawer (drawers.mjs). Tried on Mermaid 12.4.1 and 13.0.0, which show the name of every other block (mermaid-comparison/).

/** The line of a block, a `kind`, whose own title `written` takes the place of its name `name`, with what is true `evenThen`, once it is taken away: undefined when the two are the same words, which are seen. */
const hiddenByTitleSaid = (kind, name, written, evenThen = '') => (written === name ? undefined
  : `Mermaid shows only "${written}", the title written in the ${kind}, and not "${name}", the name of its block: if the name is enough, take the title of the ${kind} away${evenThen}`);

/** The line of a chart named `name` that reads as `{ title }`: undefined when its name is seen. */
export const unseenInChartSaid = (name, { title }) => (title === undefined ? undefined : hiddenByTitleSaid('chart', name, title));

/** The line of a timeline named `name` that reads as `{ title }`: undefined when its name is seen. */
export const unseenInTimelineSaid = (name, { title }) => (title === undefined
  ? `Mermaid 12 does not show "${name}", the name of its block, above a timeline; Mermaid 13 does`
  : hiddenByTitleSaid('timeline', name, title, ', though Mermaid 12 does not show the name even then'));
