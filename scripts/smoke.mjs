// Run from any directory: node scripts/smoke.mjs [path/to/dist]
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = process.argv[2]
  ? path.resolve(process.argv[2])
  : fileURLToPath(new URL('../dist/', import.meta.url));
const assets = new Set();

function assetPath(reference, from = root) {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(reference)) return null;
  const name = decodeURIComponent(reference.split(/[?#]/)[0]);
  if (!name) return null;
  const file = path.resolve(from, name);
  const relative = path.relative(root, file);
  assert(relative && !relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative), 'Asset must be inside dist: ' + reference);
  return file;
}

async function checkAsset(reference, from) {
  const file = assetPath(reference, from);
  if (!file || assets.has(file)) return file;
  const info = await stat(file);
  assert(info.isFile() && info.size > 0, 'Expected a non-empty asset: ' + reference);
  assets.add(file);
  return file;
}

function hasText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

async function checkSite() {
  const entry = await checkAsset('index.html');
  const html = await readFile(entry, 'utf8');
  const data = vm.createContext({ window: {} });
  let scripts = 0;

  for (const match of html.matchAll(/<(script|link|img)\b[^>]*?\b(?:src|href)=["']([^"']+)["'][^>]*>/gi)) {
    const [, tag, reference] = match;
    const file = await checkAsset(reference);
    if (!file) continue;
    if (file.endsWith('.css')) {
      const css = await readFile(file, 'utf8');
      for (const url of css.matchAll(/url\(\s*["']?([^"')\s]+)["']?\s*\)/gi)) {
        await checkAsset(url[1], path.dirname(file));
      }
    }
    if (tag.toLowerCase() !== 'script') continue;
    scripts++;
    const source = await readFile(file, 'utf8');
    const compiled = new vm.Script(source, { filename: path.basename(file) });
    if (['timetable.js', 'humanities.js', 'science.js', 'school.js'].includes(path.basename(file))) {
      compiled.runInContext(data, { timeout: 1000 });
    }
    // The static hero is created by the router rather than the HTML entry.
    for (const img of source.matchAll(/<img\b[^>]*?\bsrc="([\w./%-]+\.(?:webp|png|jpe?g|svg))"/gi)) {
      await checkAsset(img[1]);
    }
  }

  const { TIMETABLE, HUMANITIES, SCIENCE, SCHOOL } = data.window;
  assert(Array.isArray(TIMETABLE) && TIMETABLE.length, 'Load a non-empty course list');
  assert(Array.isArray(SCHOOL) && SCHOOL.length, 'Load at least one source');
  const books = { ...SCIENCE, ...HUMANITIES };
  const ids = new Set();
  let exercises = 0;
  for (const course of TIMETABLE) {
    const { id, name, kind, slots } = course;
    assert(hasText(id) && !ids.has(id), 'Missing or duplicate course ID: ' + id);
    ids.add(id);
    assert(hasText(name) && hasText(kind), 'Missing name or assessment type for ' + id);
    assert(Array.isArray(slots) && slots.every(hasText), 'Invalid schedule for ' + id);
    const book = books[id];
    assert(book && hasText(book.lead) && Array.isArray(book.drills) && book.drills.length, 'Missing exercises for ' + id);
    assert(book.drills.every(item => hasText(item.q) && hasText(item.a)), 'Missing question or answer for ' + id);
    for (const field of ['refs', 'evidence']) {
      assert(Array.isArray(book[field]) && book[field].every(hasText), 'Invalid ' + field + ' for ' + id);
    }
    exercises += book.drills.length;
  }
  for (const source of SCHOOL) {
    assert(hasText(source.title) && hasText(source.note) && hasText(source.tag), 'Incomplete source description');
    assert(['https:', 'http:'].includes(new URL(source.url).protocol), 'Invalid source URL');
  }
  console.log(`OK · ${assets.size} local files · ${scripts} scripts · ${ids.size} courses · ${exercises} exercises · ${SCHOOL.length} sources`);
}

try {
  await checkSite();
} catch (error) {
  console.error('Smoke check failed:', error.message);
  process.exitCode = 1;
}
