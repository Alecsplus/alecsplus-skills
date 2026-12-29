import { readFileSync } from 'node:fs';

// The content of a JSON file; a file that cannot be read or parsed throws an error naming it, because a JSON error does not say which file it comes from.
export function readJson(filePath) {
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch (error) {
    throw new Error(`Cannot read ${filePath}: ${error.message}`, { cause: error });
  }
}
