// The star button at the end of a post writes its own spoken name each time the count
// changes, so the built pages cannot show every name it will carry. This checks the
// function that writes them (src/lib/like-label.ts).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/like-label.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { likeLabel } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

/** As an accessibility checker compares two texts: lower case, no punctuation, single spaces. */
const plain = (text) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

test('the star button is named by the words and the count it shows', () => {
  // Someone using voice control says what they see on a button to press it. The button
  // shows the phrase and then the count, so its name has to start with exactly that.
  for (const starred of [false, true]) {
    for (const count of [0, 1, 2, 11, 160, 1234]) {
      const { words, name } = likeLabel(count, starred);
      const shown = `${words} ${count}`;
      assert.ok(plain(name).startsWith(plain(shown)), `showing "${shown}", the button is named "${name}"`);
    }
  }
});

test('the count is read as one star or as several', () => {
  assert.match(likeLabel(1, false).name, /\b1 star on this post/);
  assert.match(likeLabel(0, false).name, /\b0 stars on this post/);
  assert.match(likeLabel(2, true).name, /\b2 stars on this post/);
});

test('adding a star changes the words without changing the width of the button', () => {
  // The button is set in a monospaced face, so equal lengths are equal widths.
  assert.equal(likeLabel(3, false).words.length, likeLabel(4, true).words.length);
  assert.notEqual(likeLabel(3, false).words, likeLabel(4, true).words);
});
