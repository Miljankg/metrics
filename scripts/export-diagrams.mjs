// Exports every docs/diagrams/*.html (diagram-design source) to a standalone .svg next to it.
// Fonts are embedded as base64 so the SVG renders identically on GitHub and in the docs portal,
// where <img>-embedded SVGs cannot load web fonts. Run after editing a diagram: `pnpm diagrams`.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const DIR = 'docs/diagrams';
const FONTS_CSS =
  'https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500;600&family=Instrument+Serif:ital@0;1&display=swap';
// A modern UA makes Google Fonts answer with woff2 split into unicode-range subsets.
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

async function embeddedFontFaces() {
  const css = await (await fetch(FONTS_CSS, { headers: { 'user-agent': UA } })).text();
  const faces = [...css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*(@font-face\s*\{[^}]*\})/g)]
    .filter(([, subset]) => subset === 'latin')
    .map(([, , face]) => face);
  if (faces.length === 0) throw new Error('No latin @font-face blocks returned by Google Fonts');
  const embedded = await Promise.all(
    faces.map(async (face) => {
      const url = face.match(/url\((https:[^)]+)\)/)?.[1];
      if (!url) return face;
      const font = Buffer.from(await (await fetch(url)).arrayBuffer()).toString('base64');
      return face.replace(url, `data:font/woff2;base64,${font}`).replace(/\s+/g, ' ');
    }),
  );
  return embedded.join('\n');
}

// Strict SVG consumers (PowerPoint, some viewers) paint rgba()/transparent as black.
function normaliseColours(svg) {
  return svg
    .replace(
      /(fill|stroke)="rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d*\.?\d+)\s*\)"/g,
      (_, attr, r, g, b, a) =>
        `${attr}="#${[r, g, b].map((c) => Number(c).toString(16).padStart(2, '0')).join('')}" ${attr}-opacity="${a}"`,
    )
    .replace(/(fill|stroke)="transparent"/g, '$1="none"');
}

const fontFaces = await embeddedFontFaces();
const sources = (await readdir(DIR)).filter((f) => f.endsWith('.html'));

for (const file of sources) {
  const html = await readFile(join(DIR, file), 'utf8');
  let svg = html.match(/<svg[\s\S]*?<\/svg>/)?.[0];
  if (!svg) throw new Error(`${file}: no <svg> found`);
  const viewBox = svg.match(/viewBox="[\d.-]+ [\d.-]+ ([\d.]+) ([\d.]+)"/);
  if (!viewBox) throw new Error(`${file}: <svg> has no viewBox`);
  if (!/xmlns=/.test(svg)) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  // Intrinsic size: without it, <img> (GitHub, the portal) falls back to a 300px-wide thumbnail.
  if (!/<svg[^>]*\swidth=/.test(svg)) {
    svg = svg.replace('<svg', `<svg width="${viewBox[1]}" height="${viewBox[2]}"`);
  }
  svg = normaliseColours(svg).replace('<defs>', `<defs>\n<style>\n${fontFaces}\n</style>`);
  const out = join(DIR, file.replace(/\.html$/, '.svg'));
  await writeFile(out, `<?xml version="1.0" encoding="UTF-8"?>\n${svg}\n`);
  console.log(`exported ${out} (${Math.round(Buffer.byteLength(svg) / 1024)} KB)`);
}
