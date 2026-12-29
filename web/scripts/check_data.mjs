import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { exampleProblem } from './example_rules.mjs';

const file = path.resolve('src/data/kanji.json');
const manifestFile = path.resolve('src/data/manifest.json');

const dataBuf = fs.readFileSync(file);
const data = JSON.parse(dataBuf.toString('utf8'));

let manifest = null;
if (fs.existsSync(manifestFile)) {
  manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
}

const must = ['id', 'gradeLabel', 'hanja', 'reading', 'meaning', 'radical', 'radicalMeaning'];
const allHanja = new Set(data.map((k) => k.hanja));
const readings = new Map(data.map((k) => [k.hanja, k.reading]));
let ok = true;

function fail(msg) {
  ok = false;
  console.error('✗', msg);
}

function warn(msg) {
  console.warn('⚠', msg);
}

function sha256Hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function isIsoDateString(s) {
  return typeof s === 'string' && !Number.isNaN(Date.parse(s));
}

function validateOverridesFile({ kind, filePath, validateRecord }) {
  if (!fs.existsSync(filePath)) {
    fail(`missing ${kind} overrides file (${filePath})`);
    return;
  }

  let rawText = null;
  let json = null;
  try {
    rawText = fs.readFileSync(filePath, 'utf8');
    json = JSON.parse(rawText);
  } catch {
    fail(`${kind} overrides invalid JSON (${filePath})`);
    return;
  }

  const ov = json?.overrides;
  if (!Array.isArray(ov)) {
    fail(`${kind} overrides must be an array at .overrides (standardized override schema)`);
    return;
  }

  const seenId = new Set();
  const seenTarget = new Set();

  for (let i = 0; i < ov.length; i++) {
    const r = ov[i];
    if (!r || typeof r !== 'object') {
      fail(`${kind} overrides[${i}] must be an object`);
      continue;
    }

    // required meta
    for (const key of ['id', 'target', 'reason', 'source', 'updated_at']) {
      if (typeof r[key] !== 'string' || !r[key].trim()) fail(`${kind} overrides[${i}] missing/invalid '${key}'`);
    }

    if (typeof r.target === 'string' && r.target && !allHanja.has(r.target)) {
      fail(`${kind} override target '${r.target}' not found in dataset`);
    }

    if (typeof r.updated_at === 'string' && r.updated_at && !isIsoDateString(r.updated_at)) {
      fail(`${kind} overrides[${i}].updated_at must be ISO date string`);
    }

    // dedupe rules
    if (typeof r.id === 'string' && r.id) {
      if (seenId.has(r.id)) fail(`${kind} duplicate override id '${r.id}'`);
      seenId.add(r.id);
    }
    if (typeof r.target === 'string' && r.target) {
      if (seenTarget.has(r.target)) fail(`${kind} duplicate override target '${r.target}' (conflict; must be unique)`);
      seenTarget.add(r.target);
    }

    validateRecord(r, i);
  }

  // soft checks
  if (typeof json?.version !== 'number') warn(`${kind} overrides missing/invalid top-level 'version' (number)`);
  if (json?.kind !== kind) warn(`${kind} overrides top-level kind expected '${kind}', got '${String(json?.kind)}'`);
}

// manifest checks (basic integrity)
if (!manifest) {
  fail('missing manifest.json (expected at src/data/manifest.json)');
} else {
  if (typeof manifest.dataset_version !== 'string' || !manifest.dataset_version.trim()) fail('manifest.dataset_version missing/invalid');
  if (typeof manifest.schema_version !== 'number' || !Number.isFinite(manifest.schema_version)) fail('manifest.schema_version missing/invalid');
  if (typeof manifest.build_id !== 'string' || manifest.build_id.length < 8) fail('manifest.build_id missing/invalid');
  if (!manifest.checksum || typeof manifest.checksum !== 'object') fail('manifest.checksum missing/invalid');
  if (manifest.checksum) {
    if (manifest.checksum.algo !== 'sha256') fail(`manifest.checksum.algo expected sha256, got ${String(manifest.checksum.algo)}`);
    if (typeof manifest.checksum.hex !== 'string' || !/^[0-9a-f]{64}$/.test(manifest.checksum.hex)) fail('manifest.checksum.hex missing/invalid');
    if (manifest.checksum.file !== 'kanji.json') fail(`manifest.checksum.file expected kanji.json, got ${String(manifest.checksum.file)}`);

    const actual = sha256Hex(dataBuf);
    if (manifest.checksum.hex && manifest.checksum.hex !== actual) fail('manifest checksum mismatch (kanji.json)');
    if (manifest.build_id && manifest.checksum.hex && !manifest.checksum.hex.startsWith(manifest.build_id)) {
      fail('manifest.build_id must match checksum prefix');
    }
  }
  if (typeof manifest.created_at !== 'string' || Number.isNaN(Date.parse(manifest.created_at))) fail('manifest.created_at missing/invalid ISO date');
}

// override files (standardized schema)
validateOverridesFile({
  kind: 'examples_overrides',
  filePath: path.resolve('../data/examples_overrides.json'),
  validateRecord: (r, i) => {
    if (typeof r.exampleWord !== 'string' || !r.exampleWord.trim()) fail(`examples_overrides[${i}].exampleWord missing/invalid`);
    if (typeof r.exampleMeaning !== 'string' || !r.exampleMeaning.trim()) fail(`examples_overrides[${i}].exampleMeaning missing/invalid`);
    if (typeof r.exampleWord === 'string' && r.exampleWord.trim().length > 10) fail(`examples_overrides[${i}].exampleWord too long`);
    if (typeof r.exampleMeaning === 'string' && r.exampleMeaning.trim().length > 40) fail(`examples_overrides[${i}].exampleMeaning too long`);
  },
});

validateOverridesFile({
  kind: 'confusables_overrides',
  filePath: path.resolve('../data/confusables_overrides.json'),
  validateRecord: (r, i) => {
    if (!Array.isArray(r.confusables)) fail(`confusables_overrides[${i}].confusables missing/invalid (array)`);
    if (Array.isArray(r.confusables)) {
      if (r.confusables.length > 8) fail(`confusables_overrides[${i}].confusables too many (${r.confusables.length})`);
      const set = new Set();
      for (const c of r.confusables) {
        if (typeof c !== 'string' || !c) fail(`confusables_overrides[${i}].confusables bad item`);
        if (c === r.target) fail(`confusables_overrides[${i}] contains itself ('${c}')`);
        if (!allHanja.has(c)) fail(`confusables_overrides[${i}] confusable '${c}' not found in dataset`);
        if (set.has(c)) fail(`confusables_overrides[${i}] duplicate confusable '${c}'`);
        set.add(c);
      }
    }
  },
});

// counts by gradeLabel
const counts = new Map();

for (const [i, k] of data.entries()) {
  for (const key of must) {
    if (!k[key] || typeof k[key] !== 'string') fail(`missing ${key} at index ${i} (${k.id ?? 'no-id'})`);
  }

  counts.set(k.gradeLabel, (counts.get(k.gradeLabel) || 0) + 1);

  if (Array.isArray(k.confusables)) {
    if (k.confusables.length > 8) fail(`too many confusables (${k.confusables.length}) at ${k.id}`);

    const set = new Set();
    for (const c of k.confusables) {
      if (typeof c !== 'string' || !c) fail(`bad confusable at ${k.id}`);
      if (c === k.hanja) fail(`confusables contains itself at ${k.id}`);
      if (!allHanja.has(c)) fail(`confusable '${c}' not found in dataset at ${k.id}`);
      if (set.has(c)) fail(`duplicate confusable '${c}' at ${k.id}`);
      set.add(c);
    }
  }

  // 金(U+F90A)처럼 모양만 같은 호환용 코드가 섞이면 같은 한자를 다른 글자로 본다.
  if (JSON.stringify(k) !== JSON.stringify(k).normalize('NFC')) fail(`${k.id} 호환용 한자 코드가 섞임`);
  if (k.meaning.endsWith(` ${k.reading}`)) fail(`${k.id} 뜻에 음이 섞임: ${k.meaning}`);

  const problem = exampleProblem(k, readings);
  if (problem) fail(`${k.id} ${k.hanja} ${k.exampleWord}: ${problem}`);
}

// 앱 데이터와 data/ 의 원본이 갈라지면 다음 빌드 때 손본 내용이 사라진다.
const sourceFile = path.resolve('../data/kanji_8_to_5.json');
if (!dataBuf.equals(fs.readFileSync(sourceFile))) fail('data/kanji_8_to_5.json 과 web/src/data/kanji.json 이 다름 (node data/build.mjs 실행)');
const byHanja = new Map(data.map((k) => [k.hanja, k]));
for (const r of JSON.parse(fs.readFileSync(path.resolve('../data/examples_overrides.json'), 'utf8')).overrides) {
  const k = byHanja.get(r.target);
  if (k && (k.exampleWord !== r.exampleWord || k.exampleMeaning !== r.exampleMeaning)) fail(`${r.id} override가 데이터에 반영되지 않음`);
}

const expected = {
  '8급': 50,
  '7급': 50,
  '7급Ⅱ': 50,
  '6급': 75,
  '6급Ⅱ': 75,
  '5급': 100,
  '5급Ⅱ': 100,
  '4급': 250,
  '4급Ⅱ': 250,
};

for (const [label, n] of Object.entries(expected)) {
  const got = counts.get(label) || 0;
  if (got !== n) fail(`gradeLabel ${label} count expected ${n}, got ${got}`);
}

if (ok) {
  console.log('✓ data check OK');
  process.exit(0);
} else {
  process.exit(1);
}
