import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/theme.css', 'utf8');
const readTokens = (selector) => {
  const block = css.slice(css.indexOf(`${selector} {`)).split('}')[0];
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(\d+) (\d+) (\d+)/g)].map(([, name, ...rgb]) => [name, rgb.map(Number)]));
};
const light = readTokens(':root');
const themes = { light, dark: { ...light, ...readTokens('.dark') } };

const luminance = (rgb) => {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const tint = (color, base, alpha) => color.map((v, i) => v * alpha + base[i] * (1 - alpha));

const COLOURS = ['accent', 'success', 'warning', 'danger', 'swim'];

describe.each(Object.entries(themes))('%s theme', (_, t) => {
  it.each(['ink', 'muted', ...COLOURS])('%s text is readable on every background', (name) => {
    for (const background of ['background', 'surface', 'raised']) {
      expect(contrast(t[name], t[background]), background).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(COLOURS)('%s text is readable on its own tint', (name) => {
    expect(contrast(t[name], tint(t[`${name}-fill`], t.surface, 0.1))).toBeGreaterThanOrEqual(4.5);
  });

  it.each([...COLOURS, 'strava'])('white text is readable on the %s fill', (name) => {
    expect(contrast([255, 255, 255], t[`${name}-fill`])).toBeGreaterThanOrEqual(4.5);
  });
});

it('uses shared colours everywhere, so both themes always apply', () => {
  const offenders = [];
  for (const entry of readdirSync('src', { recursive: true })) {
    if (!/\.(jsx?|css)$/.test(entry) || /\.test\.|theme\.css$/.test(entry)) continue;
    readFileSync(join('src', entry), 'utf8').split('\n').forEach((line, i) => {
      if (/dark:|\b(gray|slate|zinc|blue|indigo|purple|red|rose|green|emerald|amber|yellow|orange)-\d|bg-white\b|text-black\b|['"[]#[0-9a-f]{3,8}\b|rgba\(\d/i.test(line)) offenders.push(`${entry}:${i + 1} ${line.trim()}`);
    });
  }
  expect(offenders).toEqual([]);
});

describe('theme before the first paint', () => {
  const script = readFileSync('index.html', 'utf8').match(/<script>([\s\S]*?)<\/script>/)?.[1];
  const run = (stored, pathname = '/log') => {
    const classes = new Set();
    const links = [];
    const store = { ...stored };
    runInNewContext(script, {
      localStorage: stored === null
        ? { getItem() { throw new Error('blocked'); } }
        : { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } },
      document: { documentElement: { classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) } }, createElement: () => ({}), head: { appendChild: (link) => links.push(link.href) } },
      location: { pathname },
    });
    return { dark: classes.has('dark'), store, links };
  };

  it('starts dark for new visitors and when storage is blocked', () => {
    expect(run({}).dark).toBe(true);
    expect(run(null).dark).toBe(true);
  });

  it('keeps the saved choice', () => {
    expect(run({ athleteos_theme: 'light' }).dark).toBe(false);
  });

  it('carries over a choice saved under the old misspelled name', () => {
    expect(run({ athletos_theme: 'light' })).toMatchObject({ dark: false, store: { athleteos_theme: 'light' } });
  });

  it('loads the landing picture early in the right theme, but only for visitors to that page', () => {
    expect(run({}, '/').links).toEqual(['/screenshots/dashboard-dark.webp']);
    expect(run({ athleteos_theme: 'light' }, '/').links).toEqual(['/screenshots/dashboard-light.webp']);
    expect(run({ athleteos_was_signed_in: '1' }, '/').links).toEqual([]);
    expect(run({}, '/login').links).toEqual([]);
  });
});
