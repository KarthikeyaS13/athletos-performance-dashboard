import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync('index.html', 'utf8');
const meta = (key) => html.match(new RegExp(`<meta (?:name|property)="${key}"\\s+content="([^"]+)"`))?.[1];

// Two storage keys from before the rename, and the site's real address, keep their own spelling
const ALLOWED = /athletos_(theme|token)|athelete-os\.vercel\.app/g;

it('spells AthleteOS the same way in every file', () => {
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' }).trim().split('\n');
  const misspelled = files
    .filter((file) => existsSync(file) && !/\.(png|jpg|ico)$|branding\.test\.js$/.test(file))
    .filter((file) => {
      const text = `${file}\n${readFileSync(file, 'utf8').replace(ALLOWED, '')}`;
      return /athletos|athelet|atheltes|Athlete OS|Athleteos\b/.test(text) || /AthletOS|Athelet/.test(text);
    });
  expect(misspelled).toEqual([]);
});

it('never sends people to athlete-os.vercel.app, which belongs to someone else', () => {
  for (const file of ['README.md', '.env.example', 'backend/.env.example']) {
    expect(readFileSync(file, 'utf8'), file).toContain('athelete-os.vercel.app');
    expect(readFileSync(file, 'utf8'), file).not.toContain('athlete-os.vercel.app');
  }
});

describe('page metadata', () => {
  it('names and describes the app in the browser tab and in shared links', () => {
    expect(html).toMatch(/<title>AthleteOS[^<]*<\/title>/);
    expect(meta('description')).toMatch(/training/i);
    expect(meta('og:title')).toMatch(/^AthleteOS/);
    expect(meta('og:description')).toBe(meta('description'));
    expect(meta('twitter:card')).toBe('summary_large_image');
  });

  it('points to image files that exist', () => {
    const image = meta('og:image').replace('%SITE_URL%', '');
    expect(existsSync(`public${image}`)).toBe(true);
    for (const [, href] of html.matchAll(/<link rel="[^"]*icon"[^>]*href="([^"]+)"/g)) expect(existsSync(`public${href}`), href).toBe(true);
  });
});
