// What a writing is called in what the comparison says: its type and its text, on one line.

export const writingName = (type, text) => `${type} | ${text.split('\n').join(' ⏎ ')}`;

/** The `error` of `reader` as it reads one writing, said with the writing it happened on. */
export const brokenOn = (reader, type, text, error) => new Error(`${reader} breaks on ${writingName(type, text)}: ${error.message}`, { cause: error });
