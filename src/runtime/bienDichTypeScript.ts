import { transform } from 'sucrase';

export type KetQuaBienDichTypeScript =
  | { ok: true; code: string }
  | { ok: false; message: string; line?: number; column?: number };

export interface TuyChonBienDichTs {
  /** Bật chuyển đổi JSX khi chạy tệp .tsx / .tsx.vn */
  jsx?: boolean;
}

/**
 * Gỡ bỏ cú pháp kiểu TypeScript (interface, type, enum, as, satisfies, readonly...)
 * ngay trên trình duyệt bằng Sucrase thuần JS (offline-first, không cần tải WASM nặng)
 * để thực thi an toàn trong iframe sandbox.
 */
export function bienDichTypeScriptSangJs(
  source: string,
  options: TuyChonBienDichTs = {}
): KetQuaBienDichTypeScript {
  try {
    const transforms: Array<'typescript' | 'jsx' | 'imports'> = options.jsx
      ? ['typescript', 'jsx', 'imports']
      : ['typescript', 'imports'];
    const result = transform(source, { transforms });
    return { ok: true, code: result.code };
  } catch (err) {
    const errObj = err as { message?: string; loc?: { line?: number; column?: number } };
    const rawMsg = errObj?.message || String(err);
    const line =
      typeof errObj?.loc?.line === 'number' && errObj.loc.line >= 1
        ? errObj.loc.line
        : undefined;
    const column =
      typeof errObj?.loc?.column === 'number' && errObj.loc.column >= 1
        ? errObj.loc.column
        : undefined;
    return {
      ok: false,
      message: `Lỗi biên dịch TypeScript: ${rawMsg}`,
      line,
      column,
    };
  }
}
