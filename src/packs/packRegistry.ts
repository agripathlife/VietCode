import canvasAudioRaw from './dictionaries/canvas_audio.json';
import p5Raw from './dictionaries/p5.json';
import toneRaw from './dictionaries/tone.json';
import chartRaw from './dictionaries/chart.json';
import kaplayRaw from './dictionaries/kaplay.json';
import threeRaw from './dictionaries/three.json';
import { CANVAS_AUDIO_RUNTIME_JS } from './canvasAudioRuntime';
import type { LearningPackDictionary, LearningPackId, PackKeywordEntry } from './schema';

const CANVAS_AUDIO_PACK = canvasAudioRaw as LearningPackDictionary;
const P5_PACK = p5Raw as LearningPackDictionary;
const TONE_PACK = toneRaw as LearningPackDictionary;
const CHART_PACK = chartRaw as LearningPackDictionary;
const KAPLAY_PACK = kaplayRaw as LearningPackDictionary;
const THREE_PACK = threeRaw as LearningPackDictionary;

export const DANH_SACH_GOI_HOC_TAP: LearningPackDictionary[] = [
  CANVAS_AUDIO_PACK,
  P5_PACK,
  TONE_PACK,
  CHART_PACK,
  KAPLAY_PACK,
  THREE_PACK,
];

const PACK_MAP = new Map<LearningPackId, LearningPackDictionary>(
  DANH_SACH_GOI_HOC_TAP.map((p) => [p.id, p])
);

const PACK_LOOKUP_CACHE = new Map<
  LearningPackId,
  { toVi: Map<string, string>; toOrig: Map<string, string>; byVi: Map<string, PackKeywordEntry>; byOrig: Map<string, PackKeywordEntry> }
>();

function layBangTraPack(packId: LearningPackId) {
  const cached = PACK_LOOKUP_CACHE.get(packId);
  if (cached) return cached;

  const pack = PACK_MAP.get(packId);
  const toVi = new Map<string, string>();
  const toOrig = new Map<string, string>();
  const byVi = new Map<string, PackKeywordEntry>();
  const byOrig = new Map<string, PackKeywordEntry>();

  if (pack) {
    for (const kw of pack.keywords) {
      const kOrig = kw.orig.normalize('NFC');
      const kVi = kw.vi.normalize('NFC');
      if (!kw.dottedOnly) {
        toVi.set(kOrig, kVi);
        toOrig.set(kVi, kOrig);
      }
      byVi.set(kVi, kw);
      byOrig.set(kOrig, kw);
    }
  }

  const compiled = { toVi, toOrig, byVi, byOrig };
  PACK_LOOKUP_CACHE.set(packId, compiled);
  return compiled;
}

export function layPackTheoId(packId: LearningPackId): LearningPackDictionary | undefined {
  return PACK_MAP.get(packId);
}

/**
 * Quét các chỉ thị khai báo gói trong comment đầu/thân tệp:
 * - `// @pack: canvas_audio`
 * - `/* @pack: canvas_audio *\/`
 * - `<!-- @pack: canvas_audio -->`
 */
const PACK_DIRECTIVE_RE = /(?:\/\/|\/\*|<!--)\s*@pack\s*:\s*([a-zA-Z0-9_,\s-]+?)(?=\s*(?:\*\/|-->|\r?\n|$))/gi;

export function tachDanhSachPackTuMa(source: string): LearningPackId[] {
  if (!source || !source.includes('@pack')) return [];
  const found: LearningPackId[] = [];
  const seen = new Set<LearningPackId>();

  PACK_DIRECTIVE_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = PACK_DIRECTIVE_RE.exec(source)) !== null) {
    const rawList = match[1].split(',');
    for (const item of rawList) {
      const id = item.trim().toLowerCase() as LearningPackId;
      if (PACK_MAP.has(id) && !seen.has(id)) {
        seen.add(id);
        found.push(id);
      }
    }
  }
  return found;
}

/**
 * Gộp bảng ánh xạ từ điển của các gói đang bật (giữ tách biệt khỏi lõi JS/TS).
 */
export function layBanDoAnhXaPack(
  packIds: readonly LearningPackId[],
  direction: 'to-vi' | 'to-orig'
): Map<string, string> {
  const merged = new Map<string, string>();
  for (const id of packIds) {
    const table = layBangTraPack(id);
    const src = direction === 'to-vi' ? table.toVi : table.toOrig;
    for (const [k, v] of src.entries()) {
      if (!merged.has(k)) merged.set(k, v);
    }
  }
  return merged;
}

export function traCuuTuKhoaPack(
  word: string,
  packIds: readonly LearningPackId[],
  mode: 'vi' | 'goc'
): { pack: LearningPackDictionary; entry: PackKeywordEntry } | null {
  if (!word || packIds.length === 0) return null;
  const key = word.normalize('NFC');
  for (const id of packIds) {
    const pack = PACK_MAP.get(id);
    if (!pack) continue;
    const table = layBangTraPack(id);
    const entry = mode === 'vi' ? table.byVi.get(key) : table.byOrig.get(key);
    if (entry) return { pack, entry };
  }
  return null;
}

export function layDanhSachTuKhoaPack(packIds: readonly LearningPackId[]): PackKeywordEntry[] {
  const out: PackKeywordEntry[] = [];
  for (const id of packIds) {
    const pack = PACK_MAP.get(id);
    if (pack) out.push(...pack.keywords);
  }
  return out;
}

export function coPackTrucQuan(packIds: readonly LearningPackId[]): boolean {
  return packIds.some((id) => Boolean(PACK_MAP.get(id)?.isVisual));
}

/**
 * Lấy mã JS runtime của các gói 0 KB sẵn sàng tiêm thẳng vào srcDoc của iframe sandbox.
 */
export function layRuntimePackJs(packIds: readonly LearningPackId[]): string {
  const chunks: string[] = [];
  for (const id of packIds) {
    if (id === 'canvas_audio') {
      chunks.push(CANVAS_AUDIO_RUNTIME_JS);
    }
  }
  return chunks.join('\n');
}
