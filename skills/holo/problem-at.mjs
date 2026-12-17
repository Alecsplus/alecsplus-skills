/** A problem of a holo text, said with the line of the text it is on. */
export const at = (line, problem) => `line ${line}: ${problem}`;

// The words of a statement end at ";" and "#" in Mermaid, and holo reads no tag in them.
const FORBIDDEN_IN_WORDS = /[;#<]/;
const HOLDS_NO = 'a text holds no ";", "#" or "<": Mermaid ends a statement at ";" and "#", and holo reads no tag';

/** The problem of words that hold a sign Mermaid ends a statement at or holo reads as a tag: undefined for words that are read. */
export const forbiddenWordsProblem = (words) => (FORBIDDEN_IN_WORDS.test(words) ? HOLDS_NO : undefined);
