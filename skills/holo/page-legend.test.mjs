// The legend of a page of more blocks: one, above the name of the first, with the entries of them all; where a drawing before had one, there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ASPETTI_MOVED, bottom, titledFlowchart } from './blocks-for-tests.mjs';
import { DASHED_GRAY } from './colors.mjs';
import { blockTitleRoom, legendSize } from './holo.mjs';
import { drawn, moving, placeOf, wordNamed, words } from './pages-for-tests.mjs';
import { ROAD, stradaPageText as textOf, titled } from './texts-for-tests.mjs';

const PLUM = 'plum: the store';
const BLUE = 'blue: the shop';
const strada = (...lines) => titledFlowchart('la strada', 'A["ticket"]', ...lines);
const aspetti = (...lines) => titledFlowchart('quanto aspetti', 'W["one week"]', ...lines);
// A row of a legend: its name, its words and its colour.
const row = (name, text, color) => [`${name}["${text}"]:::legend`, `style ${name} fill:${color}`];
const plum = (name) => row(name, PLUM, '#5e2a4b');
const blue = (name) => row(name, BLUE, '#1f4e8c');

const legendsOf = ({ positions }) => positions.filter(({ kind }) => kind === 'legend');
const thingsOf = ({ positions }) => positions.filter(({ kind }) => kind !== undefined && kind !== 'legend');
const cornerOf = ({ x, y }) => [x, y];
const timesWritten = (drawing, content) => words(drawing).filter(({ text }) => text === content).length;
const rulesOf = ({ elements }) => elements.filter(({ type, height, strokeColor, strokeStyle }) => type === 'line' && height === 0 && strokeColor === DASHED_GRAY && strokeStyle === 'solid');

test('the first drawing of a page of more blocks writes the legends of them all in one, above the name of the first, in the order of the text; an entry written alike in two is there once; each name stands right above its things', () => {
  const text = textOf(strada(), titled('chi parla', ...ROAD), aspetti(...plum('k1'), ...blue('k2')), titledFlowchart('e poi', ...plum('k1'), 'D["done"]', ...row('k2', PLUM, '#1f4e8c')));
  const page = drawn(text);
  assert.deepEqual(legendsOf(page), [{ kind: 'legend', names: ['quanto aspetti.k1', 'quanto aspetti.k2', 'e poi.k2'], x: 20, y: 20, width: legendSize([{ text: PLUM }]).width }]);
  assert.deepEqual([PLUM, BLUE].map((content) => timesWritten(page.drawing, content)), [2, 1]);
  assert.ok(20 + legendSize([1, 2, 3].map(() => ({ text: PLUM }))).height < wordNamed(page.drawing, 'la strada').y);
  for (const [title, thing] of [['la strada', 'A'], ['quanto aspetti', 'W'], ['e poi', 'D']]) {
    assert.equal(placeOf(page, `${title}.${thing}`).y - wordNamed(page.drawing, title).y, blockTitleRoom(title), title);
  }
  assert.ok(rulesOf(page.drawing).every(({ y }) => y > bottom(placeOf(page, 'la strada.A'))), 'no line between the legend and the first block');
  assert.deepEqual([page.saying, drawn(text, page.positions).saying, drawn(text, page.positions).positions], [[], [], page.positions]);
});

test('a page of one block keeps its legend where the block writes it, each entry a row, also one written twice', () => {
  const page = drawn(textOf(titledFlowchart('la strada', 'title["the Patatine"]:::text', ...plum('k1'), ...plum('k2'), 'A["ticket"]')));
  const [legend] = legendsOf(page);
  assert.deepEqual([legend.block, legend.names], ['la strada', ['k1', 'k2']]);
  assert.ok(placeOf(page, 'title').y < legend.y && legend.y < placeOf(page, 'A').y);
});

test('a block that says nothing but entries keeps them under its name, and the others go above', () => {
  const page = drawn(textOf(strada(...blue('k1')), titledFlowchart('i colori', ...plum('k1'), ...plum('k2'))));
  assert.deepEqual(legendsOf(page).map(({ block, names }) => [block, names]), [[undefined, ['la strada.k1']], ['i colori', ['i colori.k1', 'i colori.k2']]]);
  assert.equal(legendsOf(page)[1].y - wordNamed(page.drawing, 'i colori').y, blockTitleRoom('i colori'));
});

test('a --move of any entry, also of one drawn once for two blocks, moves the legend and nothing else, and it stays there; one that puts it over a thing or a name is refused by that --move', () => {
  const text = textOf(strada(...plum('k')), aspetti(...plum('k'), ...blue('j')));
  const first = drawn(text);
  for (const name of ['la strada.k', 'quanto aspetti.k', 'j']) {
    const moved = drawn(text, first.positions, moving([name, 500, 90]));
    assert.deepEqual([cornerOf(legendsOf(moved)[0]), moved.saying, thingsOf(moved)], [[500, 90], [], thingsOf(first)], name);
    assert.deepEqual(drawn(text, moved.positions).positions, moved.positions, name);
  }
  const [card, title] = [placeOf(first, 'quanto aspetti.W'), wordNamed(first.drawing, 'quanto aspetti')];
  assert.throws(() => drawn(text, first.positions, moving(['j', card.x, card.y])), new RegExp(`fix --move "quanto aspetti\\.j" 20 ${card.y}, not the check:\\n- legend "${PLUM}, ${BLUE}" and card "one week" overlap`));
  assert.throws(() => drawn(text, first.positions, moving(['j', title.x, title.y])), /and title "quanto aspetti" overlap/);
  assert.throws(() => drawn(text, first.positions, moving(['k', 20, 20])), /"k" is a thing of more blocks: name it as one of "la strada\.k", "quanto aspetti\.k"/);
});

test('a first drawing given a --move of the legend stands as without it, but for the legend', () => {
  const text = textOf(strada(...plum('k')), aspetti());
  const page = drawn(text, undefined, moving(['k', 20, 900]));
  assert.deepEqual([cornerOf(legendsOf(page)[0]), thingsOf(page)], [[20, 900], thingsOf(drawn(text))]);
});

test('an arrow of a block over the legend of the page is as one over the title of another: a --move that brings it is refused; one the text brings takes its block below the legend, said moved', () => {
  const page = (...lines) => textOf(strada('B["piece"]', ...plum('k'), ...lines), aspetti());
  const first = drawn(page());
  const apart = drawn(page(), first.positions, moving(['quanto aspetti', 20, 700], ['B', 20, 500], ['k', 20, 350]));
  assert.deepEqual(apart.saying, []);
  const tied = drawn(page('A --> B'), apart.positions);
  assert.deepEqual([cornerOf(legendsOf(tied)[0]), tied.saying], [[20, 350], [ASPETTI_MOVED.replace('quanto aspetti', 'la strada'), ASPETTI_MOVED]]);
  assert.ok(wordNamed(tied.drawing, 'la strada').y > 350 + legendSize([{ text: PLUM }]).height);
  const { y } = placeOf(tied, 'la strada.A');
  assert.throws(() => drawn(page('A --> B'), tied.positions, moving(['k', 20, y + 100])), /fix --move "la strada\.k" 20 [\d.]+, not the check:\n- arrow from "la strada\.A" to "la strada\.B" passes over legend/);
});

test('the line that parts two blocks is not drawn over a legend put between them', () => {
  const text = textOf(strada(...plum('k')), aspetti());
  const first = drawn(text);
  const [rule] = rulesOf(first.drawing);
  assert.deepEqual(rulesOf(drawn(text, first.positions, moving(['k', 20, rule.y - 13])).drawing), []);
  assert.equal(rulesOf(drawn(text, first.positions, moving(['k', 600, 20])).drawing).length, 1);
});

test('an entry new to a saved drawing joins the legend of the page, which stays where it stands; the blocks come down when it reaches them', () => {
  const first = drawn(textOf(strada(...plum('k')), aspetti()));
  const joined = drawn(textOf(strada(...plum('k')), aspetti(...blue('j'))), first.positions);
  assert.deepEqual(joined.saying, ['new: quanto aspetti.j, in a provisional place in the legend']);
  assert.deepEqual(legendsOf(joined).map(({ names, x, y }) => ({ names, x, y })), [{ names: ['la strada.k', 'quanto aspetti.j'], x: 20, y: 20 }]);
  assert.deepEqual(thingsOf(joined), thingsOf(first));
  const many = [1, 2, 3, 4].flatMap((each) => row(`j${each}`, `row ${each}`, '#1f4e8c'));
  const grown = drawn(textOf(strada(...plum('k')), aspetti(...many)), first.positions);
  assert.deepEqual(cornerOf(legendsOf(grown)[0]), [20, 20]);
  assert.ok(wordNamed(grown.drawing, 'la strada').y > bottom(wordNamed(grown.drawing, 'row 4')), JSON.stringify(grown.positions));
  assert.deepEqual(grown.saying.filter((line) => line.startsWith('moved:')), [ASPETTI_MOVED.replace('quanto aspetti', 'la strada'), ASPETTI_MOVED]);
});

test('a legend whose entries all change their name stays where it stood: with the title of their block, or on a page of one block', () => {
  const first = drawn(textOf(strada(...plum('k')), aspetti()), undefined, moving(['k', 500, 90]));
  const renamed = drawn(textOf(titledFlowchart('la via', 'A["ticket"]', ...plum('k')), aspetti()), first.positions);
  assert.deepEqual(legendsOf(renamed).map(({ names, x, y }) => ({ names, x, y })), [{ names: ['la via.k'], x: 500, y: 90 }]);
  const alone = drawn(textOf(strada(...plum('k'))));
  const other = drawn(textOf(strada(...plum('j'))), alone.positions);
  assert.deepEqual([cornerOf(legendsOf(other)[0]), thingsOf(other)], [cornerOf(legendsOf(alone)[0]), thingsOf(alone)]);
});

// A page of one block with its legend written above its card, or below it.
const legendAbove = (entry, card) => textOf(titledFlowchart('la strada', ...plum(entry), card));
const legendBelow = (entry, card) => textOf(titledFlowchart('la strada', card, ...plum(entry)));

test('the names of the only entry and of the only thing changed together, the legend stays where it stood and the thing is drawn clear of it, where the old one stood when the legend is not there', () => {
  const above = drawn(legendAbove('k', 'A["ticket"]'));
  const under = drawn(legendAbove('j', 'N["ticket"]'), above.positions);
  assert.deepEqual(cornerOf(legendsOf(under)[0]), cornerOf(legendsOf(above)[0]));
  assert.ok(placeOf(under, 'N').y > legendsOf(under)[0].y + legendSize([{ text: PLUM }]).height, JSON.stringify(under.positions));
  assert.deepEqual(under.saying, ['new: N, in a provisional place at the bottom', 'new: j, in a provisional place in the legend']);
  const below = drawn(legendBelow('k', 'A["ticket"]'));
  const again = drawn(legendBelow('j', 'N["ticket"]'), below.positions);
  assert.deepEqual([cornerOf(placeOf(again, 'N')), cornerOf(legendsOf(again)[0])], [cornerOf(placeOf(below, 'A')), cornerOf(legendsOf(below)[0])]);
  assert.deepEqual(again.saying, ['new: N, in a provisional place at the top', 'new: j, in a provisional place in the legend']);
  assert.deepEqual(drawn(legendBelow('k', 'N["ticket"]'), below.positions).saying, ['new: N, in a provisional place at the top']);
});

test('a legend whose entries all changed their names makes way for a card that grows, as one that kept them does', () => {
  const before = drawn(legendBelow('k', 'A["ticket"]'));
  const grown = 'A["ticket<br>for<br>every<br>till"]';
  const [kept, renamed] = ['k', 'j'].map((entry) => drawn(legendBelow(entry, grown), before.positions));
  assert.deepEqual([placeOf(renamed, 'A'), cornerOf(legendsOf(renamed)[0])], [placeOf(kept, 'A'), cornerOf(legendsOf(kept)[0])]);
});

test('the block of the legend taken away, the page is drawn again with no legend, whatever diagram stays, with its title or without', () => {
  const kinds = [['timeline', 'monday : wakes : eats'], ['sequenceDiagram', 'A->>B: hi'], ['xychart-beta', 'x-axis [a, b]', 'y-axis 0 --> 10', 'bar [3, 4]']];
  for (const lines of kinds) {
    const titledStays = titled('poi', ...lines);
    const before = drawn(textOf(strada(...plum('k')), titledStays));
    for (const stays of [titledStays, lines]) assert.deepEqual(legendsOf(drawn(textOf(stays), before.positions)), [], stays.join('\n'));
  }
});

test('an entry given to a saved page with no legend starts one above every block, said new, and nothing else moves', () => {
  const first = drawn(textOf(strada(), aspetti()));
  const text = textOf(strada(), aspetti(...plum('k')), titledFlowchart('e poi', 'D["done"]', ...plum('k')));
  const page = drawn(text, first.positions);
  assert.deepEqual(page.saying, ['new: quanto aspetti.k, in a provisional place in the legend', 'new: e poi.D, in a provisional place with its block, drawn anew']);
  assert.ok(bottom(wordNamed(page.drawing, PLUM)) < wordNamed(page.drawing, 'la strada').y, JSON.stringify(page.positions));
  assert.deepEqual(thingsOf(page).slice(0, 2), thingsOf(first));
  assert.equal(placeOf(page, 'e poi.D').y - wordNamed(page.drawing, 'e poi').y, blockTitleRoom('e poi'));
});

test('a legend saved in its block, on a page drawn before the page had its own or when the block was alone, stays there with its block; an entry new to another block joins it, and one written alike is not drawn twice', () => {
  const alone = drawn(textOf(strada(...plum('k'))));
  const [saved] = legendsOf(alone);
  const text = textOf(strada(...plum('k')), aspetti(...plum('k'), ...blue('j')));
  const page = drawn(text, alone.positions);
  assert.deepEqual(legendsOf(page).map(({ block, names, x, y }) => ({ block, names, x, y })), [{ block: 'la strada', names: ['la strada.k', 'quanto aspetti.j'], x: saved.x, y: saved.y }]);
  assert.equal(timesWritten(page.drawing, PLUM), 1);
  assert.deepEqual([drawn(text, page.positions).positions, drawn(text, page.positions).saying], [page.positions, []]);
  for (const name of ['j', 'quanto aspetti.k']) assert.deepEqual(cornerOf(legendsOf(drawn(text, page.positions, moving([name, 500, 90])))[0]), [500, 90], name);
  // Two blocks, each with the legend an older holo wrote in it: both stay, alike as they are.
  const { y } = placeOf(page, 'quanto aspetti.W');
  const old = [...page.positions.map((line) => (line.kind === 'legend' ? { ...line, names: ['la strada.k'] } : line)), { block: 'quanto aspetti', kind: 'legend', names: ['quanto aspetti.k'], x: 600, y, width: 220 }];
  assert.deepEqual(legendsOf(drawn(textOf(strada(...plum('k')), aspetti(...plum('k'))), old)).map(({ block, x, y }) => [block, x, y]), [['la strada', saved.x, saved.y], ['quanto aspetti', 600, y]]);
});

test('the legend of a page left with one block stays where it stood, with the entries of that block', () => {
  const first = drawn(textOf(strada(...plum('k')), aspetti(...blue('j'))));
  const alone = drawn(textOf(strada(...plum('k'))), first.positions);
  assert.deepEqual(legendsOf(alone).map(({ block, names, x, y }) => ({ block, names, x, y })), [{ block: 'la strada', names: ['k'], x: 20, y: 20 }]);
  assert.deepEqual(alone.saying, []);
});
