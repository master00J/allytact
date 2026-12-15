// Losse beelden om de opmaak te controleren: node scripts/stills.mjs <taal> <frame> [frame...]
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const [lang = 'en', ...frames] = process.argv.slice(2);
const browserExecutable = process.env.REMOTION_BROWSER || null;
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.jsx') });
const composition = await selectComposition({ serveUrl, id: 'Allytact-' + lang, inputProps: { lang }, browserExecutable });
mkdirSync('out/stills', { recursive: true });
for (const frame of frames.map(Number)) {
  const output = `out/stills/${lang}-${String(frame).padStart(4, '0')}.png`;
  await renderStill({ composition, serveUrl, frame, output, inputProps: { lang }, browserExecutable, scale: 0.5 });
  console.log(output);
}
