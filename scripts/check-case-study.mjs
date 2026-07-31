import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const requiredFiles = [
  'README.md',
  'docs/architecture.md',
  'docs/engineering-decisions.md',
  'docs/reliability-security.md',
];

const errors = [];

for (const relativePath of requiredFiles) {
  const absolutePath = resolve(root, relativePath);
  if (!existsSync(absolutePath)) {
    errors.push(`Missing required file: ${relativePath}`);
    continue;
  }

  const content = readFileSync(absolutePath, 'utf8');

  if (/\/Users\/|[A-Za-z]:\\Users\\/.test(content)) {
    errors.push(`${relativePath} contains an absolute local filesystem path`);
  }

  const secretPatterns = [
    /sk-(?:proj-)?[A-Za-z0-9_-]{20,}/,
    /AIza[0-9A-Za-z_-]{20,}/,
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    /(?:DATABASE|JWT|REDIS|DICOM|ORTHANC|CLOUDFLARE)_\w*(?:KEY|SECRET|TOKEN|PASSWORD)\s*=\s*[^.\s]/i,
  ];

  for (const pattern of secretPatterns) {
    if (pattern.test(content)) {
      errors.push(`${relativePath} matches a secret-like pattern: ${pattern}`);
    }
  }

  const links = [...content.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)].map((match) => match[1]);
  for (const target of links) {
    if (/^(?:https?:|mailto:|#)/.test(target)) continue;
    const fileTarget = target.split('#')[0];
    if (!fileTarget) continue;
    if (!existsSync(resolve(dirname(absolutePath), fileTarget))) {
      errors.push(`${relativePath} links to missing file: ${target}`);
    }
  }
}

const readme = readFileSync(resolve(root, 'README.md'), 'utf8').toLowerCase();
for (const phrase of ['source code is private', 'system architecture', 'reliability, security']) {
  if (!readme.includes(phrase)) {
    errors.push(`README.md is missing required disclosure or section: ${phrase}`);
  }
}

if (errors.length > 0) {
  console.error('Case-study validation failed:\n');
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`Case-study validation passed (${requiredFiles.length} documents checked).`);
