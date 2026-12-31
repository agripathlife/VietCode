import { layRuntimePackJs } from '../packs/packRegistry';
import type { LearningPackId } from '../packs/schema';

export interface RuntimeBridgeMessage {
  source: 'vietcode-sandbox';
  runId: string;
  level: 'log' | 'warn' | 'error' | 'info';
  message: string;
  vnLine?: number;
}

export interface HoverLineMessage {
  source: 'vietcode-sandbox';
  type: 'VC_HOVER_LINE';
  runId: string;
  line: number;
  tag: string;
}

export interface ClearHoverMessage {
  source: 'vietcode-sandbox';
  type: 'VC_CLEAR_HOVER';
  runId: string;
}

export interface ClickLineMessage {
  source: 'vietcode-sandbox';
  type: 'VC_CLICK_LINE';
  runId: string;
  line: number;
  tag: string;
}

export type SandboxIncomingMessage =
  | RuntimeBridgeMessage
  | HoverLineMessage
  | ClearHoverMessage
  | ClickLineMessage;

/**
 * Script soi phần tử khi di chuột trong Live Preview iframe.
 * Dùng 1 overlay cố định (pointer-events: none) để không phá layout gốc,
 * có debounce nhẹ + lọc trùng dòng để không giật khi di chuột nhanh.
 * Hỗ trợ Alt+Click để nhảy thẳng con trỏ trình soạn thảo tới dòng mã tương ứng.
 */
function taoHoverInspectorScript(
  runId: string,
  initialEnabled: boolean,
  initialOutlineAll: boolean
): string {
  const safeRunId = JSON.stringify(runId);
  const initFlag = initialEnabled ? 'true' : 'false';
  const initOutlineFlag = initialOutlineAll ? 'true' : 'false';
  return `<script>(function(){var RUN_ID=${safeRunId};var enabled=${initFlag};var outlineAll=${initOutlineFlag};var lastLine=0;var hoverTimer=null;var box=null;var label=null;var currentEl=null;var xrayStyle=null;var xrayLayer=null;var xrayRaf=0;var SKIP_TAGS={HTML:1,HEAD:1,META:1,TITLE:1,STYLE:1,SCRIPT:1,LINK:1,BR:1,NOSCRIPT:1};function taoOverlay(){if(box||!document.body)return;box=document.createElement("div");box.setAttribute("data-vc-overlay","1");box.style.cssText="position:fixed;pointer-events:none;z-index:2147483646;display:none;border:1.5px solid #38bdf8;background:rgba(56,189,248,0.12);border-radius:3px;box-sizing:border-box;transition:top 55ms ease,left 55ms ease,width 55ms ease,height 55ms ease;";label=document.createElement("div");label.setAttribute("data-vc-overlay","1");label.style.cssText="position:fixed;pointer-events:none;z-index:2147483647;display:none;background:#0ea5e9;color:#082f49;font:600 10px/14px ui-monospace,Menlo,Consolas,monospace;padding:1px 5px;border-radius:3px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.35);";document.body.appendChild(box);document.body.appendChild(label);}function anOverlay(sendClear){if(hoverTimer){clearTimeout(hoverTimer);hoverTimer=null;}currentEl=null;if(box)box.style.display="none";if(label)label.style.display="none";if(sendClear&&lastLine!==0){lastLine=0;try{parent.postMessage({source:"vietcode-sandbox",type:"VC_CLEAR_HOVER",runId:RUN_ID},"*");}catch(e){}}}function capNhatViTri(el,line){taoOverlay();if(!box||!label||!el)return;var r=el.getBoundingClientRect();if(r.width===0&&r.height===0){anOverlay(true);return;}box.style.display="block";box.style.top=r.top+"px";box.style.left=r.left+"px";box.style.width=r.width+"px";box.style.height=r.height+"px";var tagName=(el.tagName||"").toLowerCase();label.textContent="<"+tagName+"> · d."+line+" · Alt+Click";label.style.display="block";var lt=r.top>=20?r.top-19:r.bottom+3;var ll=Math.max(4,Math.min(window.innerWidth-170,r.left));label.style.top=lt+"px";label.style.left=ll+"px";}function nhanPhanTu(el){var t=(el.tagName||"").toLowerCase();var id=el.id?("#"+el.id):"";var cls="";if(el.classList&&el.classList.length){var cArr=[];for(var k=0;k<el.classList.length&&k<2;k++){cArr.push(el.classList[k]);}if(cArr.length)cls="."+cArr.join(".");}return t+id+cls;}function xoaXray(){if(xrayRaf){cancelAnimationFrame(xrayRaf);xrayRaf=0;}if(xrayStyle&&xrayStyle.parentNode)xrayStyle.parentNode.removeChild(xrayStyle);xrayStyle=null;if(xrayLayer&&xrayLayer.parentNode)xrayLayer.parentNode.removeChild(xrayLayer);xrayLayer=null;}function vaCham(a,b){return!(a.r<=b.l||a.l>=b.r||a.b<=b.t||a.t>=b.b);}function veKhungXray(){if(!outlineAll||!document.body)return;if(!xrayStyle){xrayStyle=document.createElement("style");xrayStyle.setAttribute("data-vc-outline-style","1");xrayStyle.textContent="body *:not([data-vc-overlay]):not([data-vc-xray-layer]):not([data-vc-xray-label]):not(script):not(style):not(meta):not(link):not(title):not(br){outline:1px dashed rgba(56,189,248,0.5) !important;outline-offset:-1px !important;}";(document.head||document.documentElement).appendChild(xrayStyle);}if(!xrayLayer){xrayLayer=document.createElement("div");xrayLayer.setAttribute("data-vc-xray-layer","1");xrayLayer.style.cssText="position:fixed;inset:0;pointer-events:none;z-index:2147483640;overflow:hidden;";document.body.appendChild(xrayLayer);}while(xrayLayer.firstChild)xrayLayer.removeChild(xrayLayer.firstChild);var els=document.body.querySelectorAll("*");var maxLabels=120;var count=0;var vw=window.innerWidth||1200;var vh=window.innerHeight||800;var used=[];for(var i=0;i<els.length&&count<maxLabels;i++){var el=els[i];if(SKIP_TAGS[el.tagName])continue;if(el.getAttribute("data-vc-overlay")==="1"||el.getAttribute("data-vc-xray-layer")==="1"||el.getAttribute("data-vc-xray-label")==="1")continue;var r=el.getBoundingClientRect();if(r.width<24||r.height<16)continue;if(r.bottom<0||r.top>vh||r.right<0||r.left>vw)continue;var text=nhanPhanTu(el);var estW=Math.min(148,Math.ceil(text.length*5.4)+8);var estH=11;var cand=[{l:Math.max(1,Math.min(vw-estW-1,r.left)),t:r.top>=estH+1?r.top-estH:Math.max(1,r.top+1)},{l:Math.max(1,Math.min(vw-estW-1,r.right-estW)),t:r.top>=estH+1?r.top-estH:Math.max(1,r.top+1)},{l:Math.max(1,Math.min(vw-estW-1,r.left)),t:r.bottom+estH<vh?r.bottom+1:Math.max(1,r.bottom-estH-1)}];var chosen=null;for(var c=0;c<cand.length;c++){var rect={l:cand[c].l,t:cand[c].t,r:cand[c].l+estW,b:cand[c].t+estH};var hit=false;for(var u=0;u<used.length;u++){if(vaCham(rect,used[u])){hit=true;break;}}if(!hit){chosen=rect;break;}}if(!chosen)continue;used.push(chosen);var tagEl=document.createElement("span");tagEl.setAttribute("data-vc-xray-label","1");tagEl.textContent=text;tagEl.style.cssText="position:fixed;top:"+chosen.t+"px;left:"+chosen.l+"px;pointer-events:none;background:rgba(14,165,233,0.86);color:#041e2e;font:600 9px/10px ui-monospace,Menlo,Consolas,monospace;padding:1px 4px 0;border-radius:2px 2px 0 0;white-space:nowrap;max-width:148px;overflow:hidden;text-overflow:ellipsis;opacity:0.9;box-shadow:0 1px 2px rgba(0,0,0,0.28);";xrayLayer.appendChild(tagEl);count+=1;}}function lenLichVeXray(){if(!outlineAll||xrayRaf)return;xrayRaf=requestAnimationFrame(function(){xrayRaf=0;veKhungXray();});}function capNhatXray(){if(outlineAll){if(document.body){veKhungXray();setTimeout(veKhungXray,120);}else{document.addEventListener("DOMContentLoaded",function(){veKhungXray();setTimeout(veKhungXray,120);},{once:true});}}else{xoaXray();}}document.addEventListener("mouseover",function(ev){if(!enabled)return;var raw=ev.target;if(!raw||!raw.closest)return;if(raw.getAttribute&&(raw.getAttribute("data-vc-overlay")==="1"||raw.getAttribute("data-vc-xray-label")==="1"))return;var el=raw.closest("[data-vc-line]");if(!el){if(hoverTimer){clearTimeout(hoverTimer);hoverTimer=null;}anOverlay(true);return;}var line=parseInt(el.getAttribute("data-vc-line")||"",10);if(!line||isNaN(line))return;currentEl=el;capNhatViTri(el,line);if(line===lastLine)return;if(hoverTimer)clearTimeout(hoverTimer);hoverTimer=setTimeout(function(){hoverTimer=null;if(!enabled||!currentEl)return;lastLine=line;try{parent.postMessage({source:"vietcode-sandbox",type:"VC_HOVER_LINE",runId:RUN_ID,line:line,tag:(el.tagName||"").toLowerCase()},"*");}catch(e){}},35);},true);document.addEventListener("click",function(ev){if(!enabled||!ev.altKey)return;var raw=ev.target;if(!raw||!raw.closest)return;var el=raw.closest("[data-vc-line]");if(!el)return;var line=parseInt(el.getAttribute("data-vc-line")||"",10);if(!line||isNaN(line))return;ev.preventDefault();ev.stopPropagation();try{parent.postMessage({source:"vietcode-sandbox",type:"VC_CLICK_LINE",runId:RUN_ID,line:line,tag:(el.tagName||"").toLowerCase()},"*");}catch(e){}},true);document.documentElement.addEventListener("mouseleave",function(){anOverlay(true);});window.addEventListener("scroll",function(){if(enabled&&currentEl){var line=parseInt(currentEl.getAttribute("data-vc-line")||"",10);if(line)capNhatViTri(currentEl,line);}if(outlineAll)lenLichVeXray();},true);window.addEventListener("resize",function(){if(outlineAll)lenLichVeXray();});window.addEventListener("load",function(){if(outlineAll)veKhungXray();});window.addEventListener("message",function(ev){if(ev.source!==parent)return;var d=ev.data;if(!d||d.source!=="vietcode-parent")return;if(d.type==="VC_SET_INSPECT"){enabled=Boolean(d.enabled);if(!enabled)anOverlay(true);return;}if(d.type==="VC_SET_OUTLINE_ALL"){outlineAll=Boolean(d.enabled);capNhatXray();}});capNhatXray();})();</script>`;
}

/**
 * Tạo đoạn script cầu nối ghi đè console.log/warn/error và window.onerror,
 * đồng thời tính lại số dòng tương ứng bên mã tiếng Việt (trừ dòng offset của phần wrapper).
 */
function taoBridgeScript(runId: string, scriptLineOffset: number): string {
  const safeRunId = JSON.stringify(runId);
  return `<script>
(function() {
  var RUN_ID = ${safeRunId};
  var LINE_OFFSET = ${scriptLineOffset};
  var MAX_TOTAL = 250;
  var WINDOW_MS = 250;
  var MAX_PER_WINDOW = 60;
  var totalSent = 0;
  var windowStart = Date.now();
  var windowSent = 0;
  var warnedTotal = false;
  var warnedBurst = false;

  function dinhDang(giaTri) {
    if (giaTri === null) return "null";
    if (giaTri === undefined) return "undefined";
    if (typeof giaTri === "string") return giaTri;
    if (giaTri instanceof Error) return giaTri.name + ": " + giaTri.message;
    try {
      return JSON.stringify(giaTri, null, 2);
    } catch (e) {
      return String(giaTri);
    }
  }

  function guiTho(level, text, line) {
    var payload = {
      source: "vietcode-sandbox",
      runId: RUN_ID,
      level: level,
      message: text,
    };
    if (typeof line === "number" && line > 0) {
      payload.vnLine = line;
    }
    try {
      parent.postMessage(payload, "*");
    } catch (e) {}
  }

  function gui(level, args, line) {
    var now = Date.now();
    if (now - windowStart > WINDOW_MS) {
      windowStart = now;
      windowSent = 0;
      warnedBurst = false;
    }
    if (totalSent >= MAX_TOTAL) {
      if (!warnedTotal) {
        warnedTotal = true;
        guiTho("warn", "Đã chặn thêm log sau " + MAX_TOTAL + " dòng để tránh treo trình duyệt (nghi vòng lặp vô hạn). Bấm Dừng để hủy chạy.");
      }
      return;
    }
    if (level !== "error" && windowSent >= MAX_PER_WINDOW) {
      if (!warnedBurst) {
        warnedBurst = true;
        guiTho("warn", "Mã đang in quá nhanh, tạm giới hạn bớt log để giữ giao diện mượt.");
      }
      return;
    }
    var parts = [];
    for (var i = 0; i < args.length; i++) {
      parts.push(dinhDang(args[i]));
    }
    totalSent += 1;
    windowSent += 1;
    guiTho(level, parts.join(" "), line);
  }

  function tachSoDongTuStack(stack) {
    if (!stack || typeof stack !== "string") return undefined;
    var match = stack.match(/<anonymous>:(\\d+):(\\d+)/) || stack.match(/about:srcdoc:(\\d+):(\\d+)/);
    if (!match) return undefined;
    var raw = parseInt(match[1], 10);
    if (isNaN(raw)) return undefined;
    var mapped = raw - LINE_OFFSET;
    return mapped >= 1 ? mapped : undefined;
  }

  ["log", "warn", "error", "info"].forEach(function(lv) {
    var goc = console[lv];
    console[lv] = function() {
      gui(lv, arguments);
      if (goc) {
        try { goc.apply(console, arguments); } catch (e) {}
      }
    };
  });

  window.addEventListener("error", function(ev) {
    var rawLine = ev && typeof ev.lineno === "number" ? ev.lineno : 0;
    var mapped = rawLine > 0 ? rawLine - LINE_OFFSET : undefined;
    if (ev && ev.error && ev.error.stack && (!mapped || mapped < 1)) {
      mapped = tachSoDongTuStack(ev.error.stack);
    }
    var msg = (ev && ev.message) ? ev.message : "Lỗi thực thi không xác định";
    gui("error", [msg], mapped && mapped >= 1 ? mapped : undefined);
  });

  window.addEventListener("unhandledrejection", function(ev) {
    var reason = ev && ev.reason;
    var line = reason && reason.stack ? tachSoDongTuStack(reason.stack) : undefined;
    gui("error", ["Promise bị từ chối:", reason], line);
  });
})();
</script>`;
}

export interface TaoSrcDocJsOptions {
  title?: string;
  isTypeScript?: boolean;
  packIds?: readonly LearningPackId[];
  externalPackScripts?: Partial<Record<LearningPackId, string>>;
}

function buildExternalPackTags(
  packIds: readonly LearningPackId[] | undefined,
  externalPackScripts: Partial<Record<LearningPackId, string>> | undefined
): string[] {
  if (!packIds?.length || !externalPackScripts) return [];
  const tags: string[] = [];
  for (const id of packIds) {
    const raw = externalPackScripts[id];
    if (!raw) continue;
    const safe = raw.replace(/<\/script>/gi, '<\\/script>');
    tags.push(`<script data-vc-pack="${id}">\n${safe}\n</script>`);
  }
  return tags;
}

/**
 * Tự động đánh thức AudioContext của Tone.js trên Chrome Android / iOS Safari.
 * Dùng touchend/pointerup/click/keydown (không dùng pointerdown đơn lẻ hay { once: true })
 * vì Chrome Android chỉ cấp quyền phát âm thanh sau sự kiện hoàn tất chạm/nhấn.
 */
function taoToneUnlockScript(): string {
  return `<script data-vc-tone-unlock="1">(function(){var unlocking=false;function wake(){var T=window.Tone;if(!T||!T.context)return;var st=T.context.state;if(st==="running")return;if(unlocking)return;unlocking=true;try{var raw=T.context.rawContext;if(raw&&raw.createBuffer&&raw.createBufferSource){var buf=raw.createBuffer(1,1,raw.sampleRate||22050);var src=raw.createBufferSource();src.buffer=buf;src.connect(raw.destination);src.start(0);}}catch(e){}try{var p=T.start?T.start():(T.context.resume?T.context.resume():null);if(p&&p.then){p.then(function(){unlocking=false;},function(){unlocking=false;});}else{unlocking=false;}}catch(e){unlocking=false;}}["touchend","pointerup","click","keydown"].forEach(function(ev){window.addEventListener(ev,wake,{capture:true,passive:true});});document.addEventListener("visibilitychange",function(){if(!document.hidden){unlocking=false;}});})();</script>`;
}

/**
 * Tạo nội dung srcDoc an toàn cho <iframe sandbox="allow-scripts"> khi chạy JavaScript / TypeScript thuần.
 * Đảm bảo mã nguồn người dùng bắt đầu ở số dòng đã biết chính xác để map lỗi 1-1.
 */
export function taoSrcDocJavaScript(
  transpiledJs: string,
  runId: string,
  options: TaoSrcDocJsOptions = {}
): string {
  // Đếm chính xác số dòng trước khi chèn mã người dùng
  const bridge = taoBridgeScript(runId, 0);
  const escapedCode = transpiledJs.replace(/<\/script>/gi, '<\\/script>');
  const packJs = options.packIds?.length
    ? layRuntimePackJs(options.packIds).replace(/<\/script>/gi, '<\\/script>')
    : '';
  const externalTags = buildExternalPackTags(options.packIds, options.externalPackScripts);
  const usesTone = Boolean(options.packIds?.includes('tone'));
  const hasVisualPack = Boolean(packJs || externalTags.length > 0 || (options.packIds?.length ?? 0) > 0);
  const usesP5 = Boolean(options.packIds?.includes('p5'));
  const heading = options.title ?? (options.isTypeScript ? 'Đã chạy mã TypeScript' : 'Đã chạy mã JavaScript');
  const tsShim = options.isTypeScript
    ? 'var exports = {}; var module = { exports: exports }; var require = function(id) { throw new Error("Sandbox trình duyệt chưa hỗ trợ import module ngoài (" + id + ") khi chạy đơn tệp TypeScript."); };'
    : '';

  const headAndBodyPrefix = [
    '<!doctype html>',
    '<html lang="vi">',
    '<head>',
    '<meta charset="UTF-8" />',
    '<style>',
    'body{margin:0;padding:18px;background:#0f172a;color:#e2e8f0;font-family:ui-sans-serif,system-ui,sans-serif;}',
    '.hop{max-width:560px;margin:0 auto;border:1px solid #2e323e;border-radius:10px;background:#1b1d24;padding:18px;}',
    'h1{margin:0 0 8px;font-size:15px;font-weight:600;color:#f8fafc;}',
    'p{margin:0;font-size:13px;line-height:1.6;color:#94a3b8;}',
    'pre{margin:14px 0 0;padding:12px;border-radius:8px;background:#111217;border:1px solid #262a34;color:#a7f3d0;font-size:12px;line-height:1.55;overflow:auto;white-space:pre-wrap;}',
    '#vc-stage{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;min-height:200px;}',
    '#vc-stage canvas{border-radius:10px;border:1px solid #334155;box-shadow:0 8px 24px rgba(0,0,0,0.35);max-width:100%;height:auto;}',
    '.vc-hint{margin-top:10px;text-align:center;font-size:12px;color:#94a3b8;}',
    '</style>',
    bridge,
    ...(packJs ? [`<script data-vc-pack="1">${packJs}</script>`] : []),
    ...externalTags,
    ...(usesTone ? [taoToneUnlockScript()] : []),
    '</head>',
    '<body>',
    ...(hasVisualPack
      ? [
          '<div id="vc-stage"></div>',
          '<p class="vc-hint">Bấm chuột hoặc nhấn phím trực tiếp lên khung vẽ để tương tác / bật âm thanh.</p>',
          '<pre id="vc-out" style="display:none">Đang thực thi...</pre>',
        ]
      : [
          '<div class="hop">',
          `<h1>${heading}</h1>`,
          '<p>Kết quả <code>in_ra(...)</code> và lỗi thực thi được gửi trực tiếp xuống khung Terminal bên dưới.</p>',
          '<pre id="vc-out">Đang thực thi...</pre>',
          '</div>',
        ]),
    '<script>',
    'var __vcLines = [];',
    'var __vcLogGoc = console.log;',
    'console.log = function(){ if (__vcLines.length < 250) { var s = Array.prototype.map.call(arguments, function(a){ return typeof a === "object" ? JSON.stringify(a) : String(a); }).join(" "); __vcLines.push(s); var el = document.getElementById("vc-out"); if (el) el.textContent = __vcLines.join("\\n"); } else if (__vcLines.length === 250) { __vcLines.push("... (đã dừng hiển thị thêm sau 250 dòng)"); var elCap = document.getElementById("vc-out"); if (elCap) elCap.textContent = __vcLines.join("\\n"); } __vcLogGoc.apply(console, arguments); };',
    ...(tsShim ? [tsShim] : []),
    'try {',
    '/*__VC_START__*/',
  ].join('\n');

  const lineOffset = headAndBodyPrefix.split('\n').length;
  // Tính lại offset chuẩn vì bridge script nằm bên trong nhiều dòng
  const fixedPrefix = headAndBodyPrefix;
  const finalBridge = taoBridgeScript(runId, lineOffset);

  const prefixWithFinalOffset = fixedPrefix.replace(bridge, finalBridge);
  const exactOffset = prefixWithFinalOffset.split('\n').length;

  const p5BootstrapLines = usesP5
    ? [
        'if (typeof setup === "function") window.setup = setup;',
        'if (typeof draw === "function") window.draw = draw;',
        'if (typeof mousePressed === "function") window.mousePressed = mousePressed;',
        'if (typeof keyPressed === "function") window.keyPressed = keyPressed;',
        'if (window.p5 && !window.p5.instance && (typeof window.setup === "function" || typeof window.draw === "function")) {',
        '  new window.p5(undefined, document.getElementById("vc-stage") || undefined);',
        '}',
      ]
    : [];

  // Chèn lại script thực thi với offset chính xác tới từng dòng
  const scriptBlock = [
    escapedCode,
    ...p5BootstrapLines,
    '} catch (__vcErr) {',
    '  var __vcLine;',
    '  if (__vcErr && __vcErr.stack) {',
    '    var __m = String(__vcErr.stack).match(/about:srcdoc:(\\d+):/) || String(__vcErr.stack).match(/<anonymous>:(\\d+):/);',
    `    if (__m) { var __raw = parseInt(__m[1], 10); if (!isNaN(__raw) && __raw - ${exactOffset} >= 1) __vcLine = __raw - ${exactOffset}; }`,
    '  }',
    '  parent.postMessage({ source: "vietcode-sandbox", runId: ' +
      JSON.stringify(runId) +
      ', level: "error", message: (__vcErr && __vcErr.name ? __vcErr.name + ": " : "") + (__vcErr && __vcErr.message ? __vcErr.message : String(__vcErr)), vnLine: __vcLine }, "*");',
    '  var __el = document.getElementById("vc-out"); if (__el) { __el.style.display = "block"; __el.style.color = "#fca5a5"; __el.textContent = "Lỗi: " + (__vcErr && __vcErr.message ? __vcErr.message : String(__vcErr)); }',
    '}',
    'if (__vcLines.length === 0) { var __el2 = document.getElementById("vc-out"); if (__el2 && __el2.textContent === "Đang thực thi...") __el2.textContent = "(Không có dữ liệu in_ra)"; }',
    '</script>',
    '</body>',
    '</html>',
  ].join('\n');

  return prefixWithFinalOffset + '\n' + scriptBlock;
}

export interface TaoSrcDocHtmlOptions {
  inspectHover?: boolean;
  outlineAll?: boolean;
  packIds?: readonly LearningPackId[];
  externalPackScripts?: Partial<Record<LearningPackId, string>>;
}

/**
 * Tạo srcDoc cho file HTML/JS: chèn bridge script (+ gói học tập + script soi hover / khung X-Ray)
 * vào đầu <head> để giữ nguyên ánh xạ data-vc-line và hỗ trợ đầy đủ gói 0 KB lẫn gói lazy.
 */
export function taoSrcDocHtml(
  transpiledHtml: string,
  runId: string,
  options: TaoSrcDocHtmlOptions = {}
): string {
  const bridgeSingleLine = taoBridgeScript(runId, 0).replace(/\n+/g, ' ');
  const hoverScript = taoHoverInspectorScript(
    runId,
    options.inspectHover !== false,
    Boolean(options.outlineAll)
  );
  const packJsRaw = options.packIds?.length ? layRuntimePackJs(options.packIds) : '';
  const packScript = packJsRaw
    ? `<script data-vc-pack="1">${packJsRaw
        .replace(/<\/script>/gi, '<\\/script>')
        .replace(/\r?\n+/g, ' ')}</script>`
    : '';
  const externalTags = buildExternalPackTags(options.packIds, options.externalPackScripts).join('');
  const toneUnlockTag = options.packIds?.includes('tone') ? taoToneUnlockScript() : '';
  const injected = `${bridgeSingleLine}${packScript}${externalTags}${toneUnlockTag}${hoverScript}`;
  if (/<head\b[^>]*>/i.test(transpiledHtml)) {
    return transpiledHtml.replace(/<head\b[^>]*>/i, (match) => `${match}${injected}`);
  }
  if (/<html\b[^>]*>/i.test(transpiledHtml)) {
    return transpiledHtml.replace(/<html\b[^>]*>/i, (match) => `${match}<head>${injected}</head>`);
  }
  return `${injected}${transpiledHtml}`;
}

/**
 * Trích xuất số dòng từ lỗi Python traceback của Pyodide (ví dụ: File "<exec>", line 12).
 */
export function tachSoDongLoiPython(tracebackText: string): number | undefined {
  const matches = [...tracebackText.matchAll(/File "<exec>", line (\d+)/g)];
  if (matches.length === 0) return undefined;
  const last = matches[matches.length - 1];
  const parsed = parseInt(last[1], 10);
  return Number.isNaN(parsed) ? undefined : parsed;
}
