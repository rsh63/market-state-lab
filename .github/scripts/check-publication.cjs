const fs = require('node:fs');

const months = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const editionPattern = /^\d{4}-\d{2}-\d{2}\.md$/;

function checkPublication(readme, filenames) {
  const issues = filenames.filter(name => editionPattern.test(name)).sort();
  const latest = issues.at(-1);
  if (!latest) return ['No dated editions found.'];

  const sections = readme.split(/^## Archive[ \t]*\r?$/m);
  if (sections.length !== 2) return ['README must contain exactly one ## Archive heading.'];
  const [navigation, archive] = sections;
  const links = [
    ['Latest GitHub companion', navigation.match(/\[Latest GitHub companion\]\(([^)]+)\)/)?.[1]],
    ['Start here → Latest', navigation.match(/^- \*\*Latest:\*\* \[[^\]]+\]\(([^)]+)\)/m)?.[1]],
  ];
  const errors = links
    .filter(([, target]) => target !== latest)
    .map(([label]) => label + ' must link to ' + latest);
  if (!/^- \[Dated editions\]\(#archive\)[ \t]*\r?$/m.test(navigation)) {
    errors.push('Repository map must use the year-neutral Dated editions link.');
  }

  const knownIssues = new Set(issues);
  const seenIssues = new Set();
  const seenGroups = new Set();
  let group = null;
  let previousGroup = null;
  for (const line of archive.split(/\r?\n/)) {
    if (/^#{1,6}[ \t]/.test(line)) {
      const heading = line.match(/^### ([A-Za-z]+) (\d{4})[ \t]*$/);
      const monthIndex = heading ? months.indexOf(heading[1]) : -1;
      group = monthIndex < 0 ? null : heading[2] + '-' + String(monthIndex + 1).padStart(2, '0');
      if (!group) {
        errors.push('Invalid archive heading: ' + line);
      } else {
        if (seenGroups.has(group)) errors.push('Duplicate archive month: ' + group);
        if (previousGroup && group > previousGroup) errors.push('Archive months must be newest first: ' + group);
        seenGroups.add(group);
        previousGroup = group;
      }
    }
    for (const match of line.matchAll(/\]\((\d{4}-\d{2}-\d{2}\.md)\)/g)) {
      const issue = match[1];
      if (!knownIssues.has(issue)) errors.push('Archive links to nonexistent edition: ' + issue);
      if (seenIssues.has(issue)) errors.push('Duplicate archive edition: ' + issue);
      seenIssues.add(issue);
      const expected = issue.slice(0, 7);
      if (group !== expected) {
        errors.push('Archive edition ' + issue + ' belongs under ' + expected + ', not ' + (group || 'an unrecognized month heading') + '.');
      }
    }
  }
  for (const issue of issues) {
    if (!seenIssues.has(issue)) errors.push('Archive is missing ' + issue);
  }
  return errors;
}

if (require.main === module) {
  const issues = fs.readdirSync('.', { withFileTypes: true })
    .filter(entry => entry.isFile() && editionPattern.test(entry.name))
    .map(entry => entry.name);
  const errors = checkPublication(fs.readFileSync('README.md', 'utf8'), issues);
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else {
    console.log('README navigation and archive verified through ' + issues.sort().at(-1));
  }
}

module.exports = { checkPublication };
