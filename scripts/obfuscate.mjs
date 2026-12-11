// Writes obfuscated copies of the site's own scripts to assets/js/dist/ for production builds.
//
//   npm ci && npm run obfuscate && hugo --minify
//
// The readable sources in assets/js stay as they are. Each template loads js/dist/<name>.js when
// it exists and falls back to js/<name>.js, so local `hugo server` keeps the readable files until
// you run this (delete assets/js/dist to go back). It must run before Hugo builds, because Hugo
// fingerprints each script and writes its hash into the page.
import {mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import JavaScriptObfuscator from 'javascript-obfuscator';

const source = new URL('../assets/js/', import.meta.url).pathname;
const output = join(source, 'dist');
// Third-party files (the theme's search and highlighting) are already public libraries. Only ours.
const ours = ['duck-duel.js', 'f16-flyover.js', 'glyph-loop.js', 'home-lock.js', 'research-scene.js'];

// Kept light enough for the animation loops: no control-flow flattening or dead code, which slow
// the per-frame drawing. Names become opaque and every string is moved into an encoded table.
const options = {
    target: 'browser',
    compact: true,
    simplify: true,
    identifierNamesGenerator: 'hexadecimal',
    renameGlobals: false,
    stringArray: true,
    stringArrayEncoding: ['base64'],
    stringArrayThreshold: 0.85,
    stringArrayRotate: true,
    stringArrayShuffle: true,
    stringArrayWrappersCount: 1,
    splitStrings: false,
    transformObjectKeys: false,
    controlFlowFlattening: false,
    deadCodeInjection: false,
    selfDefending: false,
    debugProtection: false,
    disableConsoleOutput: false,
    unicodeEscapeSequence: false,
    seed: 20260101,
};

await rm(output, {recursive: true, force: true});
await mkdir(output, {recursive: true});
const present = new Set(await readdir(source));
for (const name of ours) {
    if (!present.has(name)) throw new Error(`Missing script ${name}`);
    const code = await readFile(join(source, name), 'utf8');
    const result = JavaScriptObfuscator.obfuscate(code, options).getObfuscatedCode();
    await writeFile(join(output, name), result);
    console.log(`${name}: ${code.length.toLocaleString()} -> ${result.length.toLocaleString()} bytes`);
}
