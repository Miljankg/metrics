// Turns a diagram-design HTML file into the standalone SVG that docs embed. Shared by
// `pnpm diagrams` (export-diagrams.mjs) and the guard test that checks every .svg is current.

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

/**
 * The exported file for one diagram.
 * @param {string} html the diagram's HTML source
 * @param {string} fontFaces `@font-face` rules to embed (the guard test passes '')
 * @param {string} name file name, for error messages
 */
export function diagramSvg(html, fontFaces, name = 'diagram') {
  let svg = html.match(/<svg[\s\S]*?<\/svg>/)?.[0];
  if (!svg) throw new Error(`${name}: no <svg> found`);
  const viewBox = svg.match(/viewBox="[\d.-]+ [\d.-]+ ([\d.]+) ([\d.]+)"/);
  if (!viewBox) throw new Error(`${name}: <svg> has no viewBox`);
  if (!/xmlns=/.test(svg)) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  // Intrinsic size: without it, <img> (GitHub, the portal) falls back to a 300px-wide thumbnail.
  if (!/<svg[^>]*\swidth=/.test(svg)) {
    svg = svg.replace('<svg', `<svg width="${viewBox[1]}" height="${viewBox[2]}"`);
  }
  svg = normaliseColours(svg).replace('<defs>', `<defs>\n<style>\n${fontFaces}\n</style>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n${svg}\n`;
}

/** An exported SVG with its embedded fonts taken out, to compare with `diagramSvg(html, '')`. */
export function withoutFonts(svg) {
  return svg.replace(/<defs>\n<style>\n[\s\S]*?\n<\/style>/, '<defs>\n<style>\n\n</style>');
}
