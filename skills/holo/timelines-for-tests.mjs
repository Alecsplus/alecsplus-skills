// What the tests of the timeline share: the holo text they draw, and the middle of a thing drawn.

// A holo text of the blocks `blocks`, each the lines inside it, with prose between them.
export const textOf = (...blocks) => ['Says: the plugin went out in two months', '', 'Sources:', '- .claude-plugin/plugin.json:3', '', ...blocks.flatMap((block) => ['```mermaid', ...block, '```', '', 'Prose.', ''])].join('\n');
export const centre = ({ x, width }) => x + width / 2;
