// For each type, a block that is `right`, with what holo and Mermaid read of it, and one that is `wrong`: tried before comparing, they
// say that what holo and Mermaid read is really seen. Of a wrong block Mermaid has no reading; only an emphasis is one of its own.

const REFUSED = undefined;

export const SAMPLES = {
  flowchart: {
    right: {
      text: 'flowchart LR\na["one<br>two"]\nmy_b{"three"}\nsubgraph g["four"]\nc["five"]\nend\na -->|"six"| my_b\na --> my_b\nmy_b --> c',
      reading: { things: ['five', 'four', 'one\ntwo', 'three'], arrows: [['a', 'my_b', 'six'], ['a', 'my_b', ''], ['my_b', 'c', '']] },
    },
    wrong: { text: 'flowchart LR\na[one', reading: REFUSED },
  },
  sequence: {
    right: {
      text: 'sequenceDiagram\nparticipant A as one\nA->>B: two\nNote over A,B: three\nB-->>A: four',
      reading: { participants: ['B', 'one'], lines: [['A', 'B', 'two'], ['A', 'B', 'three'], ['B', 'A', 'four']] },
    },
    wrong: { text: 'sequenceDiagram\nA->>', reading: REFUSED },
  },
  state: {
    right: {
      text: 'stateDiagram-v2\nstate "one" as s1\ns1 --> s_2 : two\ns_2 --> s1',
      reading: { things: ['one', 's_2'], arrows: [['s1', 's_2', 'two'], ['s_2', 's1', '']] },
    },
    wrong: { text: 'stateDiagram-v2\ns1 -->', reading: REFUSED },
  },
  xychart: {
    right: {
      text: 'xychart-beta\ntitle "one"\nx-axis "two" [a, "b c"]\ny-axis "three" 0 --> 10\nbar [1, 2]\nline [3, 4.5]',
      reading: { titles: ['one', 'two', 'three'], categories: ['a', 'b c'], range: [0, 10], bar: [1, 2], line: [3, 4.5], bars: 2, points: 2 },
    },
    wrong: { text: 'xychart-beta\nx-axis [a, b\nbar [1, 2]', reading: REFUSED },
  },
  timeline: {
    right: {
      text: 'timeline\ntitle one\nsection two\nthree : four : five\nsection six\nseven : eight',
      reading: {
        title: 'one',
        sections: ['two', 'six'],
        moments: [{ section: 0, words: 'three', events: ['four', 'five'] }, { section: 1, words: 'seven', events: ['eight'] }],
      },
    },
    wrong: { text: 'timeline\nsection one : two : three\n: : four', reading: REFUSED },
  },
  title: {
    right: { text: '---\ntitle: "one: two"\n---\nflowchart LR\na["x"]', reading: { title: 'one: two' } },
    wrong: { text: '---\ntitle: one: two\n---\nflowchart LR\na["x"]', reading: REFUSED },
  },
  emphasis: {
    right: { text: 'stateDiagram-v2\nstate "one * two" as s', reading: { emphasis: false } },
    wrong: { text: 'stateDiagram-v2\nstate "one *two*" as s', reading: { emphasis: true } },
  },
};
