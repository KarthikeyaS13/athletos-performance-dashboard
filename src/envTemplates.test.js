import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const NAME = /(?:process\.env|\benv)\.([A-Z][A-Z_]+)/g;
const readNames = (files) => new Set(files.flatMap((file) => [...readFileSync(file, 'utf8').matchAll(NAME)].map((m) => m[1])));
const filesIn = (folder) =>
  readdirSync(folder, { recursive: true }).filter((f) => /\.js$/.test(f) && !/node_modules|^test\//.test(f)).map((f) => `${folder}/${f}`);

const readTemplate = (file) => {
  const variables = {};
  let comment = [];
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const [, name, value] = line.match(/^#? ?([A-Z][A-Z_]+)=(.*)$/) ?? [];
    if (name) variables[name] = { value, comment: comment.join(' ') };
    else if (line.startsWith('#')) comment.push(line.slice(1).trim());
    else comment = [];
    if (name) comment = [];
  }
  return variables;
};

const templates = [
  { file: '.env.example', used: readNames(['vercel.ts', 'vite.config.js']) },
  { file: 'backend/.env.example', used: readNames(filesIn('backend')) },
];

describe.each(templates)('$file', ({ file, used }) => {
  const variables = readTemplate(file);

  it('lists every variable the code reads', () => {
    expect([...used].filter((name) => !variables[name])).toEqual([]);
  });

  it('says for each one whether it is needed, what it looks like and where it comes from', () => {
    for (const [name, { comment }] of Object.entries(variables)) {
      expect(comment, name).toMatch(/\b(Required|Optional)\b/);
      expect(comment, name).toMatch(/Example:/);
      expect(comment, name).toMatch(/Where:/);
    }
  });

  it('leaves every secret empty', () => {
    const secrets = Object.entries(variables).filter(([name]) => /SECRET|KEY|DATABASE_URL|PASSWORD/.test(name));
    for (const [name, { value }] of secrets) expect(value, name).toBe('');
  });
});

it('keeps backend secrets out of everything the browser downloads', () => {
  const source = readdirSync('src', { recursive: true }).filter((f) => /\.jsx?$/.test(f) && !/\.test\./.test(f));
  expect(source.filter((f) => /import\.meta\.env\.VITE|process\.env/.test(readFileSync(`src/${f}`, 'utf8')))).toEqual([]);
});

it('tracks only the templates, never a real .env file', () => {
  const tracked = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' }).split('\n');
  expect(tracked.filter((f) => /(^|\/)\.env/.test(f)).sort()).toEqual(['.env.example', 'backend/.env.example']);
  for (const name of ['.env', '.env.local', '.env.production', 'backend/.env', 'backend/.env.production']) {
    expect(execFileSync('git', ['check-ignore', name], { encoding: 'utf8' }).trim()).toBe(name);
  }
});
