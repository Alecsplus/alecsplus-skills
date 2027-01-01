// One example of Mermaid for each construct that holo reads, in one place for every type of block. mermaid-proved.test.mjs reads
// each with holo and asks every construct a drawer says it reads to have its own; the comparison with Mermaid
// (mermaid-comparison/compare.mjs) draws each on the Mermaid of every version the title of references/mermaid.md names. The
// examples are written as the Mermaid docs write them (the catalogue of .scratch/holo-mermaid/research/01-catalogo-mermaid.md,
// read from the source of Mermaid 12.4.1).
//
// A construct is named as its reader names it in `reads` (a drawer has it, holo-text.mjs has `BLOCK_READS`): the key of
// each type is that name and its value the examples of the construct, each the lines of a whole block. A new construct
// of a reader needs its examples here, or the proof is red with its name. Of the two forms of a corner word, both Mermaid
// draw `<sub>`; `<small>`, of the texts saved before, Mermaid 13 shows with its signs.

const flowchart = (...lines) => ['flowchart TB', ...lines];
const withSubgraph = flowchart('subgraph shop["the shop"]', '  one["one"]', '  two["two"]', 'end');
const arrowBetween = (link) => flowchart('card["a card"]', 'store["the store"]', `card ${link} store`);
const threeCards = (...lines) => flowchart('card["a card"]', 'store["the store"]', 'shelf["the shelf"]', ...lines);
const kindOf = (name) => flowchart(`card["a card"]:::${name}`);
const propertyOf = (list) => flowchart('card["a card"]', `classDef old ${list}`, 'class card old');
const shapeOf = (shape, label) => flowchart(`thing@{ shape: ${shape}, label: "${label}" }`);
// A block along the direction `word`, and a fence along `word` in a block that opens with `header`, as the docs write one:
// an arrow to the fence itself, none from what it holds to what is outside it.
const along = (word) => [`flowchart ${word}`, 'card["a card"]', 'store["the store"]', 'card --> store'];
const fenceAlong = (header, word) => [
  header, 'card["a card"]', 'subgraph shop["the shop"]', `  direction ${word}`, '  one["one"]', '  two["two"]', 'end', 'one --> two', 'card --> shop',
];

// The chart of the examples of an xychart, opened as `opening`: each construct is in the line that has it.
const xychart = (opening, ...lines) => [opening, ...lines];
const barsOf = (opening) => ({
  'statement header': [xychart(opening, 'x-axis [a, b]', 'y-axis 0 --> 10', 'bar [1, 2]')],
  'statement title': [xychart(opening, 'title "commits a month"', 'x-axis [a, b]', 'y-axis 0 --> 10', 'bar [1, 2]')],
  'statement x-axis': [xychart(opening, 'x-axis [a, b]', 'y-axis 0 --> 10', 'bar [1, 2]')],
  'x-axis title': [xychart(opening, 'x-axis "month" [a, b]', 'y-axis 0 --> 10', 'bar [1, 2]')],
  'x-axis category in quotes': [xychart(opening, 'x-axis [a, "dec 2026"]', 'y-axis 0 --> 10', 'bar [1, 2]')],
  'statement y-axis': [xychart(opening, 'x-axis [a, b]', 'y-axis 0 --> 10', 'bar [1, 2]')],
  'y-axis title': [xychart(opening, 'x-axis [a, b]', 'y-axis "commits" 0 --> 10', 'bar [1, 2]')],
  'statement bar': [xychart(opening, 'x-axis [a, b]', 'y-axis 0 --> 10', 'bar [1, 2]')],
  'statement line': [xychart(opening, 'x-axis [a, b]', 'y-axis 0 --> 10', 'line [1, 2]'), xychart(opening, 'x-axis [a, b]', 'y-axis 0 --> 10', 'bar [1, 2]', 'line [2, 3]')],
  'number with decimals or a minus': [xychart(opening, 'x-axis [a, b]', 'y-axis -2.5 --> 10', 'bar [1.5, -1]')],
});

// The sequence of the examples of a sequenceDiagram: the participants A and B, and each construct in the line that has it.
const sequence = (...lines) => ['sequenceDiagram', 'participant A', 'participant B', ...lines];
const noteOf = (place) => sequence(`Note ${place}: words`);

// The timeline of the examples of a timeline: each construct in the line that has it.
const timeline = (...lines) => ['timeline', ...lines];

// The examples of a state diagram opened as `opening`, as the docs of the tag mermaid@12.4.1 write them: each construct in
// the line that has it.
const statesOf = (opening) => ({
  'statement header': [[opening, 's1 --> s2']],
  'statement state': [[opening, 's1', 's1 --> s2']],
  'state with its words': [[opening, 'state "This is a state description" as s2', 's1 --> s2']],
  'statement transition': [[opening, 's1 --> s2']],
  'transition with a label': [[opening, 's1 --> s2: A transition']],
  'start [*]': [[opening, '[*] --> s1', 's1 --> [*]']],
  'end [*]': [[opening, '[*] --> s1', 's1 --> [*]']],
});

export const EXAMPLES = {
  block: {
    comment: [flowchart('%% a comment', 'card["a card"]')],
    'frontmatter title': [['---', 'title: the road', '---', ...flowchart('card["a card"]')]],
    'frontmatter subtitle': [['---', 'title: the road', 'subtitle: "today: one card"', '---', ...flowchart('card["a card"]')]],
  },
  flowchart: {
    'statement header': [['flowchart TB', 'card["a card"]'], ['flowchart TD', 'card["a card"]'], ['flowchart LR', 'card["a card"]']],
    'statement direction': [fenceAlong('flowchart LR', 'TB')],
    'direction TB': [along('TB'), fenceAlong('flowchart LR', 'TB')],
    'direction TD': [along('TD')],
    'direction BT': [along('BT'), fenceAlong('flowchart TB', 'BT')],
    'direction LR': [along('LR'), fenceAlong('flowchart TB', 'LR')],
    'direction RL': [along('RL'), fenceAlong('flowchart TB', 'RL')],
    'statement subgraph': [withSubgraph, flowchart('subgraph bare', '  three["three"]', 'end')],
    'statement end': [withSubgraph],
    'statement thing': [
      flowchart('card["a card"]'),
      flowchart('plain[plain words]'),
      flowchart('card["a card<br>on two lines"]'),
      flowchart('card["a card<br><sub>corner word</sub>"]'),
      flowchart('card["a card<br><small>corner word</small>"]'),
      flowchart('segment[" "]'),
    ],
    'link -->': [arrowBetween('-->'), arrowBetween('-->|reads|')],
    'link -.->': [arrowBetween('-.->'), arrowBetween('-.->|"reads<br>twice"|')],
    'link ---': [arrowBetween('---'), arrowBetween('---|stand together|')],
    'link <-->': [arrowBetween('<-->'), arrowBetween('<-->|agree|')],
    'link --x': [arrowBetween('--x'), arrowBetween('--x|stops here|')],
    'link ==>': [arrowBetween('==>'), arrowBetween('==>|the main road|')],
    'label in line -- … -->': [arrowBetween('-- reads -->'), arrowBetween('-- "reads<br>twice" -->')],
    'label in line -. … .->': [arrowBetween('-. reads .->')],
    'label in line -- … ---': [arrowBetween('-- stand together ---')],
    'label in line <-- … -->': [arrowBetween('<-- agree -->')],
    'label in line -- … --x': [arrowBetween('-- stops here --x')],
    'label in line == … ==>': [arrowBetween('== the main road ==>')],
    // The order of the arrows of a chain and of a group is what Mermaid counts for linkStyle, read from its grammar: the example
    // colours the second arrow of each. The comparison with Mermaid looks at the order of the arrows, not at their colours.
    'chain a --> b --> c': [threeCards('card --> store --> shelf'), threeCards('card -- reads --> store -.-> shelf', 'linkStyle 1 stroke:#cc3333')],
    'group a & b': [threeCards('card & store --> shelf'), threeCards('card --> store & shelf', 'linkStyle 1 stroke:#cc3333')],
    'statement classDef': [propertyOf('fill:#5e2a4b')],
    'statement class': [propertyOf('fill:#5e2a4b')],
    'statement style': [flowchart('card["a card"]', 'style card fill:#1f4e8c')],
    'statement linkStyle': [flowchart('card["a card"]', 'store["the store"]', 'card --> store', 'linkStyle 0 stroke:#cc3333')],
    'node diam { }': [flowchart('choice{"go on?"}'), flowchart('choice{go on?}'), flowchart('choice{"go on?<br>or stop"}')],
    'node diam @{ shape: diam }': [shapeOf('diam', 'go on?'), shapeOf('diam', 'go on?<br>or stop')],
    'node cyl [( )]': [flowchart('base[("the store")]'), flowchart('base[(the store)]')],
    'node cyl @{ shape: cyl }': [shapeOf('cyl', 'the store')],
    'node doc @{ shape: doc }': [shapeOf('doc', 'the report')],
    'node docs @{ shape: docs }': [shapeOf('docs', 'the invoices')],
    'node cloud @{ shape: cloud }': [shapeOf('cloud', 'the internet')],
    'node browser @{ shape: browser }': [shapeOf('browser', 'the site')],
    'node person @{ shape: person }': [shapeOf('person', 'the cashier')],
    'node text @{ shape: text }': [shapeOf('text', 'a note')],
    'mark :::slot': [kindOf('slot')],
    'mark :::persona': [kindOf('persona')],
    'mark :::claude': [kindOf('claude')],
    'mark :::documents': [kindOf('documents')],
    'mark :::procedure': [kindOf('procedure')],
    'mark :::clock': [kindOf('clock')],
    'mark :::wait': [kindOf('wait')],
    'mark :::stop': [kindOf('stop')],
    'mark :::cache': [kindOf('cache')],
    'mark :::phone': [kindOf('phone')],
    'mark :::text': [kindOf('text')],
    'mark :::legend': [kindOf('legend')],
    'property fill': [propertyOf('fill:#5e2a4b')],
    'property stroke': [propertyOf('stroke:#8a6d2f')],
    'property color': [propertyOf('color:#ffffff')],
    'property opacity': [propertyOf('opacity:0.45')],
    'property font-size': [propertyOf('font-size:20px')],
  },
  sequenceDiagram: {
    'statement header': [sequence('A->>B: hello')],
    'statement participant': [sequence('A->>B: hello')],
    'statement actor': [['sequenceDiagram', 'actor A', 'participant B', 'A->>B: hello']],
    'participant alias': [['sequenceDiagram', 'actor A as Alessandro', 'participant B as la sessione', 'A->>B: hello']],
    'participant named by a message': [['sequenceDiagram', 'A->>B: hello']],
    'message ->>': [sequence('A->>B: hello')],
    'message -->>': [sequence('A-->>B: hello')],
    'message -)': [sequence('A-)B: hello')],
    'note right of': [noteOf('right of A')],
    'note left of': [noteOf('left of B')],
    'note over one': [noteOf('over A')],
    'note over two': [noteOf('over A,B')],
    'statement autonumber': [['sequenceDiagram', 'autonumber', 'participant A', 'participant B', 'A->>B: hello']],
  },
  timeline: {
    'statement header': [timeline('8 oct 2026 : 0.1.0')],
    'statement title': [timeline('title the versions of the plugin', '8 oct 2026 : 0.1.0')],
    'statement section': [timeline('section october', '8 oct 2026 : 0.1.0, the first', '19 oct : 1.0.0', 'section november', '3 nov : 1.2.0')],
    'statement moment': [timeline('8 oct 2026 : 0.1.0, the first')],
    'moment with more events': [timeline('19 oct : 1.0.0 : 1.0.1')],
    'statement event continuing a moment': [timeline('19 oct : 1.0.0', ': 1.0.1')],
  },
  'xychart-beta': barsOf('xychart-beta'),
  xychart: barsOf('xychart'),
  'stateDiagram-v2': statesOf('stateDiagram-v2'),
  stateDiagram: statesOf('stateDiagram'),
};
