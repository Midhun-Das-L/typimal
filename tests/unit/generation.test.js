const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load');

const plain = x => JSON.parse(JSON.stringify(x));

test('the same seed always produces the same test words', () => {
  const { TF } = load();
  TF.useSeed(12345);
  const a = TF.testWords(60, { punct: true, nums: true, state: { capNext: true } });
  TF.useSeed(12345);
  const b = TF.testWords(60, { punct: true, nums: true, state: { capNext: true } });
  TF.useSeed(54321);
  const c = TF.testWords(60, { punct: true, nums: true, state: { capNext: true } });
  assert.deepEqual(plain(a), plain(b));
  assert.notDeepEqual(plain(a), plain(c));
});

test('a challenge link round-trips and regenerates identical text in a fresh session', () => {
  const first = load().TF;
  const challenge = { m: 'time', n: 30, p: false, nu: false, s: 987654, w: 72, a: 97 };
  const link = first.encode(challenge);
  first.useSeed(challenge.s);
  const original = first.testWords(120, { endSentence: false });

  const friend = load().TF; // a different visitor, new JS realm
  const decoded = friend.decode(link);
  assert.deepEqual(plain(decoded), challenge);
  friend.useSeed(decoded.s);
  assert.deepEqual(plain(friend.testWords(120, { endSentence: false })), plain(original));
});

test('encode/decode survives unicode and rejects garbage', () => {
  const { TF } = load();
  const o = { name: 'Zoë 🐙', n: 1 };
  assert.deepEqual(plain(TF.decode(TF.encode(o))), o);
  assert.equal(TF.decode('%%%not-base64'), null);
});

test('punctuation mode starts with a capital and ends a sentence', () => {
  const { TF } = load();
  TF.useSeed(7);
  const w = TF.testWords(30, { punct: true, state: { capNext: true } });
  assert.match(w[0], /^["(]?[A-Z]/);
  assert.match(w[w.length - 1], /[.?!]["')]?$/);
});

test('lesson words use only unlocked letters and favour the focus key', () => {
  const { TF } = load();
  TF.useSeed(99);
  const letters = TF.LEARN_ORDER.slice(0, 8);
  const allowed = new Set(letters);
  let withFocus = 0, total = 0;
  for (let i = 0; i < 20; i++) {
    for (const w of TF.lessonWords(letters, 'r', 14)) {
      total++;
      if (w.includes('r')) withFocus++;
      for (const ch of w) assert.ok(allowed.has(ch), `"${w}" uses locked letter "${ch}"`);
    }
  }
  assert.ok(withFocus / total >= 0.4, `focus share was ${(withFocus / total).toFixed(2)}`);
});

test('code snippets tokenise into words, line breaks and indentation', () => {
  const { TF } = load();
  const t = TF.codeTokens('if x:\n    y = 1\n\nz');
  assert.deepEqual(plain(t.words), ['if', 'x:', '\n', 'y', '=', '1', '\n', 'z']);
  assert.equal(t.indent[3], 4);
});

test('every creature band is reachable and ordered', () => {
  const { TF } = load();
  const mins = TF.CREATURES.map(c => c.min);
  assert.deepEqual(plain(mins), plain([...mins].sort((a, b) => a - b)));
  assert.equal(TF.creatureFor(0).id, 'sloth');
  assert.equal(TF.creatureFor(65).id, 'hummingbird');
  assert.equal(TF.creatureFor(500).id, 'dragon');
  assert.equal(TF.creatureTitle(85, 99).phrase, 'Precise Cheetah');
  assert.equal(TF.creatureTitle(55, 96).article, 'an');
});
