#!/usr/bin/env node
/**
 * BJT Studio Pro — Automated Data & Code QA Validator (Pure Node.js, Zero Dependencies)
 * Usage: node scripts/validate-data.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const SRC_DIR = path.join(ROOT, 'src');

const WATERMARK_RE = /minainai\.taobao\.com|MANTAROU|CANG\s*MINH\s*MAN|大家网日语论坛|bbs\.topsage\.com|bszip\.com|gaubebong\.blogspot\.com/i;
const CTRL_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ufffd]/;
const AUDIO_PATH_RE = /^audio\/[0-9]{2}_[a-z0-9_]+\/[^/\x00-\x1f]+\.(mp3|m4a|ogg|wav)$/i;
const CDN_IMG_PREFIX = 'https://raw.githubusercontent.com/hakobi12/bjt-audio-cdn/main/';

const errors = [];
const warnings = [];
let checkedJsFiles = 0;
let checkedJsonFiles = 0;
let checkedQuestions = 0;
let checkedAudioTracks = 0;

function walkFiles(dir, ext) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, ext));
    else if (entry.name.endsWith(ext)) out.push(full);
  }
  return out.sort();
}

// 1. Check JS syntax across src/**/*.js (Node 18+ ESM-safe via --input-type=module)
const jsFiles = walkFiles(SRC_DIR, '.js');
for (const jf of jsFiles) {
  try {
    const src = fs.readFileSync(jf, 'utf-8');
    execFileSync(process.execPath, ['--input-type=module', '--check'], {
      input: src,
      stdio: ['pipe', 'pipe', 'pipe']
    });
    checkedJsFiles++;
  } catch (err) {
    errors.push(`[JS SYNTAX] ${path.relative(ROOT, jf)}: ${err.stderr?.toString().trim() || err.message}`);
  }
}

// 2. Load & validate data/manifest.json
const manifestPath = path.join(DATA_DIR, 'manifest.json');
let manifest = null;
try {
  manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
} catch (err) {
  errors.push(`[MANIFEST] Invalid JSON in data/manifest.json: ${err.message}`);
}

const manifestByFile = new Map();
if (manifest && Array.isArray(manifest.datasets)) {
  const seenIds = new Set();
  for (const ds of manifest.datasets) {
    if (!ds.id || !ds.file) {
      errors.push(`[MANIFEST] Dataset missing id or file: ${JSON.stringify(ds)}`);
      continue;
    }
    if (seenIds.has(ds.id)) errors.push(`[MANIFEST] Duplicate dataset id: ${ds.id}`);
    seenIds.add(ds.id);

    const fullPath = path.join(ROOT, ds.file);
    if (!fs.existsSync(fullPath)) {
      errors.push(`[MANIFEST] Missing dataset file referenced in manifest: ${ds.file}`);
    } else {
      manifestByFile.set(path.basename(fullPath), ds);
    }
  }
  if (Array.isArray(manifest.quizzes)) {
    for (const qz of manifest.quizzes) {
      if (!qz.id || !qz.file) {
        errors.push(`[MANIFEST] Quiz entry missing id or file: ${JSON.stringify(qz)}`);
        continue;
      }
      const qFull = path.join(ROOT, qz.file);
      if (!fs.existsSync(qFull)) {
        errors.push(`[MANIFEST] Missing quiz file referenced in manifest: ${qz.file}`);
      }
    }
  }
}

// 3. Deep-validate all JSON files in data/
function scanObject(obj, fileLabel, isBjtExamFile) {
  if (typeof obj === 'string') {
    const wm = obj.match(WATERMARK_RE);
    if (wm) errors.push(`[WATERMARK] ${fileLabel}: found "${wm[0]}"`);
    if (CTRL_RE.test(obj)) errors.push(`[CONTROL_CHAR] ${fileLabel}: contains illegal ASCII control character`);
    return;
  }
  if (Array.isArray(obj)) {
    for (const item of obj) scanObject(item, fileLabel, isBjtExamFile);
    return;
  }
  if (obj && typeof obj === 'object') {
    // Validate questions[] / quiz[]
    for (const key of ['questions', 'quiz']) {
      if (Array.isArray(obj[key])) {
        const seenQIds = new Set();
        for (let i = 0; i < obj[key].length; i++) {
          const q = obj[key][i];
          checkedQuestions++;
          const qTag = `${fileLabel} -> ${key}[${i}] (id=${q?.id ?? '?'})`;
          if (q.id !== undefined) {
            if (seenQIds.has(q.id)) errors.push(`[DUPLICATE_ID] ${qTag}`);
            seenQIds.add(q.id);
          }
          if (!Array.isArray(q.options)) {
            errors.push(`[OPTIONS] ${qTag}: options is not an array`);
            continue;
          }
          const minOpts = isBjtExamFile ? 4 : 3;
          if (q.options.length < minOpts || q.options.length > 4) {
            errors.push(`[OPTIONS_COUNT] ${qTag}: expected ${minOpts}..4 options, got ${q.options.length}`);
          }
          if (q.audio_track) {
            checkedAudioTracks++;
            if (!AUDIO_PATH_RE.test(q.audio_track)) {
              errors.push(`[AUDIO_FORMAT] ${qTag}: invalid audio_track "${q.audio_track}"`);
            }
          }
          if (q.image_url) {
            const relImg = q.image_url.startsWith(CDN_IMG_PREFIX)
              ? q.image_url.slice(CDN_IMG_PREFIX.length)
              : q.image_url.replace(/^\/?audio\//, '');
            const imgPath = path.join(ROOT, 'audio', relImg);
            if (fs.existsSync(path.join(ROOT, 'audio'))) {
              if (!fs.existsSync(imgPath)) {
                errors.push(`[IMAGE_MISSING] ${qTag}: missing local CDN image "${q.image_url}"`);
              } else {
                const sz = fs.statSync(imgPath).size;
                if (sz < 4000) {
                  errors.push(`[IMAGE_BLANK] ${qTag}: image "${q.image_url}" is too small (${sz}B < 4000B, likely blank page)`);
                }
              }
            }
          }
          if (typeof q.explanation === 'string' && /(?:選択肢|正解|解)[zxcv]/.test(q.explanation)) {
            errors.push(`[FONT_GLYPH] ${qTag}: explanation still contains z/x/c/v choice glyph`);
          }
          const ans = Number(q.answer);
          if (!Number.isInteger(ans) || ans < 1 || ans > q.options.length) {
            errors.push(`[ANSWER_RANGE] ${qTag}: invalid 1-indexed answer "${q.answer}"`);
          } else if (typeof q.answer_text === 'string') {
            const expected = String(q.options[ans - 1]).trim();
            const actual = q.answer_text.trim();
            if (expected !== actual) {
              errors.push(`[ANSWER_MISMATCH] ${qTag}: options[${ans - 1}]="${expected}" !== answer_text="${actual}"`);
            }
          }
        }
      }
    }

    // Validate sections[] / total_sections / page_range
    if (Array.isArray(obj.sections)) {
      if (typeof obj.total_sections === 'number' && obj.total_sections !== obj.sections.length) {
        errors.push(`[SECTIONS_COUNT] ${fileLabel}: total_sections=${obj.total_sections} !== sections.length=${obj.sections.length}`);
      }
      for (const sec of obj.sections) {
        if (Array.isArray(sec.page_range)) {
          if (sec.page_range.length !== 2 || sec.page_range[0] > sec.page_range[1]) {
            errors.push(`[PAGE_RANGE] ${fileLabel} -> ${sec.section_id || sec.title}: invalid page_range ${JSON.stringify(sec.page_range)}`);
          }
        }
      }
    }

    for (const [k, v] of Object.entries(obj)) {
      if (k === 'reocr_reason') continue; // Allow explanatory metadata citing why a file needs re-OCR
      scanObject(v, fileLabel, isBjtExamFile);
    }
  }
}

const jsonFiles = walkFiles(DATA_DIR, '.json').filter(f => path.basename(f) !== 'manifest.json');
for (const jf of jsonFiles) {
  const name = path.basename(jf);
  let data;
  try {
    data = JSON.parse(fs.readFileSync(jf, 'utf-8'));
    checkedJsonFiles++;
  } catch (err) {
    errors.push(`[JSON_PARSE] data/${name}: ${err.message}`);
    continue;
  }

  const isBjtExam = /dokkai|mock|exam/i.test(name);
  scanObject(data, `data/${name}`, isBjtExam);

  const mEntry = manifestByFile.get(name);
  if (mEntry) {
    if (mEntry.status && data.status && mEntry.status !== data.status) {
      errors.push(`[STATUS_MISMATCH] data/${name}: file status="${data.status}" !== manifest status="${mEntry.status}"`);
    }
    if ((mEntry.audio_tracks || 0) > 0) {
      if (!Array.isArray(data.audio_tracks)) {
        errors.push(`[AUDIO] data/${name}: manifest declares ${mEntry.audio_tracks} audio_tracks but JSON has none`);
      } else {
        if (data.audio_tracks.length !== mEntry.audio_tracks) {
          errors.push(`[AUDIO_COUNT] data/${name}: JSON has ${data.audio_tracks.length} tracks !== manifest ${mEntry.audio_tracks}`);
        }
        const expectedPrefix = `${mEntry.audio_dir}/`;
        for (const track of data.audio_tracks) {
          checkedAudioTracks++;
          if (!AUDIO_PATH_RE.test(track)) {
            errors.push(`[AUDIO_FORMAT] data/${name}: invalid bjt-audio-cdn track path "${track}"`);
          } else if (mEntry.audio_dir && !track.startsWith(expectedPrefix)) {
            errors.push(`[AUDIO_DIR] data/${name}: track "${track}" does not start with "${expectedPrefix}"`);
          }
        }
      }
    }
    if (data.status === 'needs_reocr') {
      warnings.push(`[NEEDS_REOCR] data/${name}: flagged needs_reocr (${JSON.stringify(data.reocr_pages_range || [])})`);
    }
  }
}

// 4. Print Report
console.log('=== BJT Studio Pro QA Validation Report ===');
console.log(`JS modules syntax-checked : ${checkedJsFiles}`);
console.log(`JSON datasets validated   : ${checkedJsonFiles}`);
console.log(`Questions validated       : ${checkedQuestions}`);
console.log(`Audio tracks validated    : ${checkedAudioTracks}`);
if (warnings.length) {
  console.log('\nWarnings:');
  for (const w of warnings) console.log('  ⚠', w);
}
if (errors.length) {
  console.error(`\nFAILED with ${errors.length} error(s):`);
  for (const e of errors) console.error('  ✖', e);
  process.exit(1);
}
console.log('\nPASS 100%: All JS syntax, JSON schemas, questions, watermarks, control chars, and audio CDN paths are valid.');
