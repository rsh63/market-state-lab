const assert = require('node:assert/strict');
const { test } = require('node:test');
const { checkPublication } = require('./check-publication.cjs');

const files = ['2026-12-31.md', '2027-01-01.md'];
function fixture(archive, latest = '2027-01-01.md') {
  return [
    '[Latest GitHub companion](' + latest + ')',
    '- **Latest:** [Quant Market Brief](' + latest + ')',
    '- [Dated editions](#archive)',
    '## Archive',
    archive,
  ].join('\n');
}
const correct = [
  '### January 2027',
  '[January 1](2027-01-01.md)',
  '### December 2026',
  '- [December 31, 2026](2026-12-31.md)',
].join('\n');

test('December-only archive remains valid', () => {
  assert.deepEqual(checkPublication(fixture('### December 2026\n[December 31](2026-12-31.md)', files[0]), [files[0]]), []);
});
test('correct January rollover preserves December edition', () => {
  assert.deepEqual(checkPublication(fixture(correct), files), []);
});
test('January edition under December is rejected', () => {
  const wrong = '### December 2026\n[January 1](2027-01-01.md) · [December 31](2026-12-31.md)';
  assert.match(checkPublication(fixture(wrong), files).join('\n'), /belongs under 2027-01, not 2026-12/);
});
test('same month in the wrong year is rejected', () => {
  const wrong = correct.replace('January 2027', 'January 2026');
  assert.match(checkPublication(fixture(wrong), files).join('\n'), /belongs under 2027-01, not 2026-01/);
});
test('future year transition is not hardcoded', () => {
  const future = correct.replaceAll('2027', '2028').replaceAll('2026', '2027');
  assert.deepEqual(checkPublication(fixture(future, '2028-01-01.md'), ['2027-12-31.md', '2028-01-01.md']), []);
});
test('each latest link must be current', () => {
  const readme = fixture(correct);
  for (const label of ['Latest GitHub companion', 'Quant Market Brief']) {
    const stale = readme.replace('[' + label + '](2027-01-01.md)', '[' + label + '](2026-12-31.md)');
    assert.match(checkPublication(stale, files).join('\n'), /must link to 2027-01-01.md/);
  }
});
test('missing historical companion is rejected', () => {
  assert.match(checkPublication(fixture(correct.split('\n').slice(0, 2).join('\n')), files).join('\n'), /Archive is missing 2026-12-31.md/);
});
test('duplicate and dangling dated links are rejected', () => {
  const errors = checkPublication(fixture(correct + '\n[Duplicate](2026-12-31.md) · [Missing](2026-12-30.md)'), files).join('\n');
  assert.match(errors, /Duplicate archive edition: 2026-12-31.md/);
  assert.match(errors, /nonexistent edition: 2026-12-30.md/);
});
test('links without a valid month/year heading are rejected', () => {
  const wrong = correct.replace('### January 2027\n', '');
  assert.match(checkPublication(fixture(wrong), files).join('\n'), /not an unrecognized month heading/);
  assert.match(checkPublication(fixture(correct.replace('### January 2027', '### January')), files).join('\n'), /Invalid archive heading/);
});
test('duplicate and out-of-order month headings are rejected', () => {
  assert.match(checkPublication(fixture(correct + '\n### December 2026'), files).join('\n'), /Duplicate archive month/);
  const reversed = correct.split('\n').slice(2).concat(correct.split('\n').slice(0, 2)).join('\n');
  assert.match(checkPublication(fixture(reversed), files).join('\n'), /newest first/);
});
test('year-specific navigation cannot return', () => {
  assert.match(checkPublication(fixture(correct).replace('Dated editions', 'Dated 2026 editions'), files).join('\n'), /year-neutral/);
});
test('CRLF and bullet/inline link variants remain supported', () => {
  const readme = fixture(correct.replace('[January 1](2027-01-01.md)', '- [January 1](2027-01-01.md)'));
  assert.deepEqual(checkPublication(readme.replaceAll('\n', '\r\n'), files), []);
});
test('non-edition assets do not affect latest or archive checks', () => {
  assert.deepEqual(checkPublication(fixture(correct), files.concat(['2027-01-02-sources.json', '2027-01-02-cover.png', 'INAUGURAL_ISSUE.md'])), []);
});
test('missing or duplicate archive heading and empty issue list fail closed', () => {
  assert.match(checkPublication(fixture(correct).replace('## Archive', '## Archives'), files).join('\n'), /exactly one/);
  assert.match(checkPublication(fixture(correct) + '\n## Archive', files).join('\n'), /exactly one/);
  assert.match(checkPublication(fixture(correct), []).join('\n'), /No dated editions found/);
});
