// What the tests that draw by hand, calling the page of holo (holo.mjs) themselves, share: what a page says, whether it is saved, what is drawn.
import assert from 'node:assert/strict';
import { named } from './things-for-tests.mjs';

export const says = 'the Patatine are one row in MySQL';
export const sources = ['db/schema.sql:42'];

export function assertRefused(page, expected) {
  assert.throws(() => page.drawingFor('topic.excalidraw'), expected);
}

export function assertNotRefused(page) {
  assert.doesNotThrow(() => page.drawingFor('topic.excalidraw'));
}

// An arrow says what it joins: in a test about something else, A and B.
export const joins = { from: 'A', to: 'B' };

// An arrow between two cards one above the other, 300 px apart, as the drawing of a text makes it: with the things it joins.
export function arrowBetweenAAndB(page, { label, bends, placed, ...drawnAs } = {}) {
  page.card(0, 0, 200, 'one row', { thing: named('A') });
  page.card(0, 300, 200, 'one document', { thing: named('B') });
  page.arrows([{ from: [100, 54], to: [100, 300], label, bends, joins: { from: 'A', to: 'B', label, placed }, ...drawnAs }]);
}

export const labelOn = (page, content) => page.drawingFor('topic.excalidraw').elements.find(({ text }) => text === content);

export const SHAPES = ['diamond', 'cylinder', 'document', 'cloud'];
