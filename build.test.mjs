import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildStaticSite } from './scripts/build.mjs';

test('buildStaticSite generates themed dist/index.html, 404.html, and .nojekyll', async () => {
  const tempOut = await fs.mkdtemp(path.join(os.tmpdir(), 'pdf-to-book-dist-'));
  try {
    const result = await buildStaticSite({ outDir: tempOut });
    assert.deepEqual(result.files, ['index.html', '404.html', '.nojekyll']);
    assert.ok(result.bytes > 1000);

    const [indexHtml, notFoundHtml, noJekyll] = await Promise.all([
      fs.readFile(path.join(tempOut, 'index.html'), 'utf8'),
      fs.readFile(path.join(tempOut, '404.html'), 'utf8'),
      fs.readFile(path.join(tempOut, '.nojekyll'), 'utf8'),
    ]);

    assert.match(indexHtml, /PDF to Book · Lightweight PDF Studio/);
    assert.match(indexHtml, /gothic-wonderland-theme/);
    assert.match(indexHtml, /Gothic Wonderland/);
    assert.equal(notFoundHtml, indexHtml);
    assert.equal(noJekyll, '');
  } finally {
    await fs.rm(tempOut, { recursive: true, force: true });
  }
});

test('GitHub Pages YAML workflow is configured for dist build and deploy', async () => {
  const yml = await fs.readFile(path.join(process.cwd(), '.github/workflows/deploy.yml'), 'utf8');
  assert.match(yml, /npm run build/);
  assert.match(yml, /actions\/upload-pages-artifact@v3/);
  assert.match(yml, /path:\s*\.\/dist/);
  assert.match(yml, /actions\/deploy-pages@v4/);
  assert.match(yml, /pages:\s*write/);
});


test('mobile processing keeps PDF operator lists out of the sample cache and caps OCR raster size', async () => {
  const html = await fs.readFile(path.join(process.cwd(), 'index.html'), 'utf8');
  assert.match(html, /sampleCache\.set\(n,\{content\}\)/);
  assert.match(html, /pixelBudget=mobile\?1100000:2000000/);
  assert.match(html, /finally\{canvas\.width=0;canvas\.height=0;\}/);
  assert.match(html, /finally\{[\s\S]*sampleCache\.clear\(\)/);
  assert.match(html, /await ocrWorker\.terminate\(\)/);
  assert.match(html, /await pdf\.destroy\(\)/);
  assert.match(html, /prefers-reduced-motion:reduce/);
});

test('book cleanup only removes standalone numbers at page edges', async () => {
  const html = await fs.readFile(path.join(process.cwd(), 'index.html'), 'utf8');
  assert.match(html, /const isEdgePageNumber=\(lines,index\)=>/);
  assert.match(html, /if\(isEdgePageNumber\(lines,i\)\)continue/);
  assert.doesNotMatch(html, /if\(\/\^\\d\{1,4\}\$\/\.test\(t\)\)continue/);
});

test('mixed image and text pages merge OCR geometry instead of appending OCR text', async () => {
  const html = await fs.readFile(path.join(process.cwd(), 'index.html'), 'utf8');
  assert.match(html, /hasImage&&textChars<Math\.max\(120,viewport\.width\*viewport\.height\*\.0007\)/);
  assert.match(html, /ocrWordsToGeometry\(result\.data\.words\?\.length\?result\.data\.words:result\.data\.lines,ov\.scale,baseItems\)/);
  assert.match(html, /const items=baseItems\.concat\(ocrItems\),lines=groupLines\(items\)/);
  assert.doesNotMatch(html, /md=\[md,ocrText\.split/);
});

test('reading order keeps independently detected columns separate when one region contains a table', async () => {
  const html = await fs.readFile(path.join(process.cwd(), 'index.html'), 'utf8');
  assert.match(html, /return regions\.flatMap\(region=>\[\.\.\.region\]/);
  assert.doesNotMatch(html, /const all=regions\.flat\(\),tabular=/);
});

test('paragraph reconstruction separates vertical gaps and indented paragraph starts', async () => {
  const html = await fs.readFile(path.join(process.cwd(), 'index.html'), 'utf8');
  assert.match(html, /function continuesParagraph\(prev,line\)/);
  assert.match(html, /verticalGap>Math\.max\(lineHeight\*\.72,9\)/);
  assert.match(html, /indentShift>Math\.max\(line\.fontSize\*1\.15,7\)/);
  assert.match(html, /if\(continuesParagraph\(prevLine,l\)\)/);
  assert.doesNotMatch(html, /const paragraphBreak=verticalGap>/);
});

test('semantic text classification covers multilingual captions and list markers', async () => {
  const html = await fs.readFile(path.join(process.cwd(), 'index.html'), 'utf8');
  assert.match(html, /function isCaptionText\(text\)/);
  assert.match(html, /рис\\(\\?:унок\\)\\?/);
  assert.match(html, /function listMarker\(text\)/);
  assert.match(html, /const item=listMarker\(text\)/);
  assert.match(html, /text.length<=140&&l.alphaRatio>\.35/);
});
