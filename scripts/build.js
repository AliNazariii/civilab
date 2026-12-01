import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
const out = new URL('../dist/', import.meta.url);
await rm(out, { recursive: true, force: true });
await mkdir(out);
for (const name of ['index.html', 'src', 'docs', 'README.md', 'KNOWN_LIMITATIONS.md']) {
  await cp(new URL('../' + name, import.meta.url), new URL(name, out), { recursive: true });
}
await writeFile(new URL('.nojekyll', out), '');
console.log('Built static Civilab in dist/');
