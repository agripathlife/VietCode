import { layPackTheoId } from './packRegistry';
import type { LearningPackId } from './schema';

const LOADED_PACK_SCRIPT_CACHE = new Map<LearningPackId, string>();
const INFLIGHT_PACK_LOADS = new Map<LearningPackId, Promise<string>>();

/**
 * Tải mã nguồn thư viện cục bộ (public/libs/*.js) cho các gói lazy (p5.js, Tone.js...)
 * ngay trên trình duyệt để tiêm vào srcDoc của iframe sandbox (hoạt động 100% offline qua Workbox CacheFirst).
 */
export async function taiMaNguonGoi(packId: LearningPackId): Promise<string | null> {
  const pack = layPackTheoId(packId);
  if (!pack || !pack.isLazyLib || !pack.libPath) return null;

  const cached = LOADED_PACK_SCRIPT_CACHE.get(packId);
  if (cached) return cached;

  const inflight = INFLIGHT_PACK_LOADS.get(packId);
  if (inflight) return inflight;

  const promise = (async () => {
    const res = await fetch(pack.libPath!);
    if (!res.ok) {
      throw new Error(`Không tải được gói ${pack.label} từ ${pack.libPath} (HTTP ${res.status}).`);
    }
    const code = await res.text();
    LOADED_PACK_SCRIPT_CACHE.set(packId, code);
    return code;
  })();

  INFLIGHT_PACK_LOADS.set(packId, promise);
  try {
    return await promise;
  } finally {
    INFLIGHT_PACK_LOADS.delete(packId);
  }
}

export interface KetQuaNapCacGoi {
  scripts: Partial<Record<LearningPackId, string>>;
  newlyLoaded: LearningPackId[];
  errors: Array<{ packId: LearningPackId; message: string }>;
}

/**
 * Nạp song song toàn bộ gói lazy được yêu cầu trong tệp hiện tại.
 * Trả về bản đồ mã JS sẵn sàng tiêm vào srcDoc + danh sách gói vừa nạp mới để báo nhẹ trên Terminal.
 */
export async function taiMaNguonCacGoi(
  packIds: readonly LearningPackId[]
): Promise<KetQuaNapCacGoi> {
  const scripts: Partial<Record<LearningPackId, string>> = {};
  const newlyLoaded: LearningPackId[] = [];
  const errors: Array<{ packId: LearningPackId; message: string }> = [];

  const lazyIds = packIds.filter((id) => Boolean(layPackTheoId(id)?.isLazyLib));
  await Promise.all(
    lazyIds.map(async (id) => {
      const wasCached = LOADED_PACK_SCRIPT_CACHE.has(id);
      try {
        const code = await taiMaNguonGoi(id);
        if (code) {
          scripts[id] = code;
          if (!wasCached) newlyLoaded.push(id);
        }
      } catch (err) {
        errors.push({
          packId: id,
          message: err instanceof Error ? err.message : String(err),
        });
      }
    })
  );

  return { scripts, newlyLoaded, errors };
}

export function daNapGoiVaoBoNho(packId: LearningPackId): boolean {
  return LOADED_PACK_SCRIPT_CACHE.has(packId);
}

/**
 * Lấy đồng bộ các mã nguồn gói đã có sẵn trong bộ nhớ đệm (dùng cho Live Reload không cần await).
 */
export function layBanDoScriptDaNap(
  packIds: readonly LearningPackId[]
): Partial<Record<LearningPackId, string>> {
  const out: Partial<Record<LearningPackId, string>> = {};
  for (const id of packIds) {
    const code = LOADED_PACK_SCRIPT_CACHE.get(id);
    if (code) out[id] = code;
  }
  return out;
}
