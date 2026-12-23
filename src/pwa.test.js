import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('has everything a browser needs to install the app', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
  expect(manifest).toMatchObject({ name: 'AthleteOS', start_url: '/', display: 'standalone' });
  expect(manifest.icons.map((icon) => icon.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
  for (const icon of manifest.icons) {
    const png = readFileSync(`public${icon.src}`);
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes);
  }
  expect(readFileSync('index.html', 'utf8')).toContain('rel="manifest"');
  expect(existsSync('public/robots.txt')).toBe(true);
});
