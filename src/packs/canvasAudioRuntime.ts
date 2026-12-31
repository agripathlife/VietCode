/**
 * Runtime thuần JS (0 KB phụ thuộc ngoài) bọc Canvas 2D và Web Audio API.
 * Được tiêm trực tiếp vào srcDoc của iframe sandbox khi tệp khai báo `// @pack: canvas_audio`.
 * Giữ nguyên tên gốc tiếng Anh (createCanvas, playNote...) để tương thích 100% với Mã gốc.
 */
export const CANVAS_AUDIO_RUNTIME_JS = `
(function () {
  var _state = {
    canvas: null,
    ctx: null,
    width: 0,
    height: 0,
    fill: "#38bdf8",
    stroke: "#f8fafc",
    lineWidth: 2,
    rafId: 0,
    loopRunning: false,
    audioCtx: null,
    activeNotes: 0,
  };

  var _PALETTE = ["#38bdf8", "#34d399", "#f472b6", "#fbbf24", "#a78bfa", "#fb7185", "#22d3ee", "#a3e635"];
  var _NOTE_SEMITONE = {
    C: 0, "C#": 1, DB: 1, D: 2, "D#": 3, EB: 3, E: 4,
    F: 5, "F#": 6, GB: 6, G: 7, "G#": 8, AB: 8, A: 9,
    "A#": 10, BB: 10, B: 11,
  };

  function _ensureCanvas() {
    if (_state.canvas && _state.ctx) return _state.canvas;
    var existing = document.getElementById("vc-canvas");
    if (existing && existing.getContext) {
      _state.canvas = existing;
      _state.ctx = existing.getContext("2d");
      _state.width = existing.width || 480;
      _state.height = existing.height || 320;
      return existing;
    }
    return createCanvas(480, 320).canvas;
  }

  function createCanvas(width, height) {
    var w = typeof width === "number" && width > 0 ? Math.round(width) : 480;
    var h = typeof height === "number" && height > 0 ? Math.round(height) : 320;
    var canvas = document.getElementById("vc-canvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = "vc-canvas";
      canvas.style.cssText =
        "display:block;max-width:100%;height:auto;border-radius:10px;border:1px solid #334155;background:#0f172a;box-shadow:0 8px 24px rgba(0,0,0,0.35);cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;";
      var host = document.getElementById("vc-stage") || document.body;
      host.appendChild(canvas);
    }
    canvas.width = w;
    canvas.height = h;
    _state.canvas = canvas;
    _state.ctx = canvas.getContext("2d");
    _state.width = w;
    _state.height = h;
    return { canvas: canvas, ctx: _state.ctx, width: w, height: h };
  }

  function clearScreen(color) {
    _ensureCanvas();
    var ctx = _state.ctx;
    if (!ctx) return;
    if (color) {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, _state.width, _state.height);
    } else {
      ctx.clearRect(0, 0, _state.width, _state.height);
    }
  }

  function setFill(color) {
    if (color) _state.fill = color;
  }

  function setStroke(color) {
    if (color) _state.stroke = color;
  }

  function setLineWidth(px) {
    if (typeof px === "number" && px >= 0) _state.lineWidth = px;
  }

  function drawCircle(x, y, r, fill, stroke) {
    _ensureCanvas();
    var ctx = _state.ctx;
    if (!ctx) return;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
    if (fill !== null) {
      ctx.fillStyle = fill || _state.fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = _state.lineWidth;
      ctx.stroke();
    }
  }

  function drawRect(x, y, w, h, fill, radius, stroke) {
    _ensureCanvas();
    var ctx = _state.ctx;
    if (!ctx) return;
    var r = typeof radius === "number" ? Math.max(0, Math.min(radius, Math.min(w, h) / 2)) : 0;
    ctx.beginPath();
    if (r > 0 && ctx.roundRect) {
      ctx.roundRect(x, y, w, h, r);
    } else if (r > 0) {
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    } else {
      ctx.rect(x, y, w, h);
    }
    if (fill !== null) {
      ctx.fillStyle = fill || _state.fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = _state.lineWidth;
      ctx.stroke();
    }
  }

  function drawLine(x1, y1, x2, y2, color, lineWidth) {
    _ensureCanvas();
    var ctx = _state.ctx;
    if (!ctx) return;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color || _state.stroke;
    ctx.lineWidth = typeof lineWidth === "number" ? lineWidth : _state.lineWidth;
    ctx.lineCap = "round";
    ctx.stroke();
  }

  function drawText(text, x, y, color, size, align) {
    _ensureCanvas();
    var ctx = _state.ctx;
    if (!ctx) return;
    ctx.fillStyle = color || "#f8fafc";
    ctx.font = "600 " + (typeof size === "number" ? size : 16) + "px ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = align || "left";
    ctx.textBaseline = "middle";
    ctx.fillText(String(text), x, y);
  }

  function drawPolygon(points, fill, stroke) {
    _ensureCanvas();
    var ctx = _state.ctx;
    if (!ctx || !Array.isArray(points) || points.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (var i = 1; i < points.length; i += 1) {
      ctx.lineTo(points[i][0], points[i][1]);
    }
    ctx.closePath();
    if (fill !== null) {
      ctx.fillStyle = fill || _state.fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = _state.lineWidth;
      ctx.stroke();
    }
  }

  function startLoop(callback) {
    if (typeof callback !== "function") return function () {};
    if (_state.rafId) cancelAnimationFrame(_state.rafId);
    _state.loopRunning = true;
    var startTs = performance.now();
    var prevTs = startTs;

    function tick(now) {
      if (!_state.loopRunning) return;
      var dt = Math.min(0.05, Math.max(0.001, (now - prevTs) / 1000));
      var elapsed = (now - startTs) / 1000;
      prevTs = now;
      try {
        callback(dt, elapsed);
      } catch (err) {
        _state.loopRunning = false;
        throw err;
      }
      _state.rafId = requestAnimationFrame(tick);
    }

    _state.rafId = requestAnimationFrame(tick);
    return function stop() {
      _state.loopRunning = false;
      if (_state.rafId) cancelAnimationFrame(_state.rafId);
      _state.rafId = 0;
    };
  }

  function randomRange(min, max) {
    var lo = typeof min === "number" ? min : 0;
    var hi = typeof max === "number" ? max : 1;
    return lo + Math.random() * (hi - lo);
  }

  function randomColor() {
    return _PALETTE[Math.floor(Math.random() * _PALETTE.length)];
  }

  function _toCanvasPoint(ev) {
    var canvas = _ensureCanvas();
    var rect = canvas.getBoundingClientRect();
    var scaleX = rect.width ? canvas.width / rect.width : 1;
    var scaleY = rect.height ? canvas.height / rect.height : 1;
    return {
      x: (ev.clientX - rect.left) * scaleX,
      y: (ev.clientY - rect.top) * scaleY,
    };
  }

  function onCanvasClick(callback) {
    if (typeof callback !== "function") return;
    var canvas = _ensureCanvas();
    canvas.addEventListener("pointerdown", function (ev) {
      unlockAudio();
      var pt = _toCanvasPoint(ev);
      callback(pt.x, pt.y, ev);
    });
  }

  function onCanvasMove(callback) {
    if (typeof callback !== "function") return;
    var canvas = _ensureCanvas();
    canvas.addEventListener("pointermove", function (ev) {
      var pt = _toCanvasPoint(ev);
      callback(pt.x, pt.y, ev);
    });
  }

  function onKeyPress(callback) {
    if (typeof callback !== "function") return;
    window.addEventListener("keydown", function (ev) {
      if (ev.repeat) return;
      unlockAudio();
      callback(ev.key, ev);
    });
  }

  function unlockAudio(force) {
    try {
      // Nếu dự án đang dùng Tone.js, không tạo thêm AudioContext thứ 2 để tránh xung đột âm thanh trên điện thoại
      if (!force && window.Tone) {
        return null;
      }
      if (!_state.audioCtx) {
        var AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return null;
        _state.audioCtx = new AudioCtor();
      }
      if (_state.audioCtx.state === "suspended" || _state.audioCtx.state === "interrupted") {
        _state.audioCtx.resume().catch(function () {});
      }
      return _state.audioCtx;
    } catch (e) {
      return null;
    }
  }

  /* Kênh tổng hợp master (compressor + vang phòng hòa nhạc nhẹ) khởi tạo 1 lần để hợp âm luôn ấm và không bị rè */
  var _audioBus = {
    ctx: null,
    dry: null,
    wet: null,
    noiseBuf: null,
  };

  function _ensureAudioBus(ctx) {
    if (_audioBus.ctx === ctx && _audioBus.dry) return _audioBus;
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-14, ctx.currentTime);
    comp.knee.setValueAtTime(18, ctx.currentTime);
    comp.ratio.setValueAtTime(3.2, ctx.currentTime);
    comp.attack.setValueAtTime(0.004, ctx.currentTime);
    comp.release.setValueAtTime(0.18, ctx.currentTime);
    comp.connect(ctx.destination);

    var dry = ctx.createGain();
    dry.gain.setValueAtTime(0.92, ctx.currentTime);
    dry.connect(comp);

    var wet = ctx.createGain();
    wet.gain.setValueAtTime(0.22, ctx.currentTime);

    var conv = ctx.createConvolver();
    var irLen = Math.floor(ctx.sampleRate * 1.45);
    var irBuf = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (var ch = 0; ch < 2; ch += 1) {
      var data = irBuf.getChannelData(ch);
      var lp = 0;
      for (var i = 0; i < irLen; i += 1) {
        var t = i / irLen;
        var env = Math.pow(1 - t, 3.1) * (i < 160 ? i / 160 : 1);
        var white = Math.random() * 2 - 1;
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * env * 0.55;
      }
    }
    conv.buffer = irBuf;
    wet.connect(conv);
    conv.connect(comp);

    /* Bộ đệm nhiễu trắng ngắn cho tiếng búa nỉ gõ lên dây đàn */
    var nLen = Math.floor(ctx.sampleRate * 0.045);
    var nBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
    var nData = nBuf.getChannelData(0);
    for (var j = 0; j < nLen; j += 1) {
      nData[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / nLen, 2.4);
    }

    _audioBus.ctx = ctx;
    _audioBus.dry = dry;
    _audioBus.wet = wet;
    _audioBus.noiseBuf = nBuf;
    return _audioBus;
  }

  function noteToFreq(note) {
    if (typeof note === "number" && isFinite(note)) return note;
    if (typeof note !== "string") return 440;
    var m = note.trim().toUpperCase().match(/^([A-G][#B]?)(-?\d)$/);
    if (!m) return 440;
    var semitone = _NOTE_SEMITONE[m[1]];
    if (typeof semitone !== "number") return 440;
    var octave = parseInt(m[2], 10);
    var midi = (octave + 1) * 12 + semitone;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  /* Tổng hợp tiếng đàn Piano acoustic chân thực: 6 hài âm lệch inharmonicity + 2 dây đồng âm + búa nỉ + lọc giảm sáng + vang phòng */
  function playPianoNote(note, duration, velocity) {
    var ctx = unlockAudio(true);
    if (!ctx) return;
    if (_state.activeNotes >= 14) return;
    _state.activeNotes += 1;
    var bus = _ensureAudioBus(ctx);
    var freq = noteToFreq(note);
    var vel = typeof velocity === "number" ? Math.max(0.08, Math.min(1, velocity)) : 0.85;
    var now = ctx.currentTime;

    /* Nốt trầm ngân lâu hơn nốt cao giống hộp cộng hưởng piano thật */
    var naturalDecay = Math.max(0.95, Math.min(3.2, 2.55 * Math.pow(261.63 / Math.max(60, freq), 0.36)));
    var sustain = typeof duration === "number" && duration > 0 ? Math.max(duration, naturalDecay * 0.72) : naturalDecay;

    var noteGain = ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(0.32 * vel, now + 0.005);
    noteGain.gain.exponentialRampToValueAtTime(0.14 * vel, now + 0.14);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + sustain + 0.12);

    /* Bộ lọc lowpass mô phỏng dây đàn sáng lúc mới gõ búa rồi ấm dần */
    var filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.setValueAtTime(0.65, now);
    var brightCutoff = Math.min(11000, Math.max(1400, freq * (6.2 + vel * 5.0)));
    var warmCutoff = Math.min(4200, Math.max(580, freq * 2.4));
    filter.frequency.setValueAtTime(brightCutoff, now);
    filter.frequency.exponentialRampToValueAtTime(warmCutoff, now + Math.min(0.65, sustain * 0.42));

    filter.connect(noteGain);
    noteGain.connect(bus.dry);
    noteGain.connect(bus.wet);

    /* 6 hài âm có độ giãn dây thép thực tế (inharmonicity) + dây đôi unison */
    var inharm = 0.00018;
    var partials = [
      { n: 1, amp: 1.0, dec: 1.0, type: "triangle", detune: -0.9 },
      { n: 1, amp: 0.7, dec: 0.96, type: "sine", detune: 1.1 },
      { n: 2, amp: 0.36, dec: 0.70, type: "sine", detune: 0.6 },
      { n: 3, amp: 0.18, dec: 0.46, type: "sine", detune: -0.7 },
      { n: 4, amp: 0.09, dec: 0.32, type: "sine", detune: 1.3 },
      { n: 5, amp: 0.04, dec: 0.22, type: "sine", detune: -1.1 },
    ];
    for (var i = 0; i < partials.length; i += 1) {
      var p = partials[i];
      var pFreq = freq * p.n * Math.sqrt(1 + inharm * p.n * p.n);
      if (pFreq > ctx.sampleRate * 0.44) continue;
      var osc = ctx.createOscillator();
      var pGain = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(pFreq, now);
      osc.detune.setValueAtTime(p.detune, now);
      var pEnd = now + Math.max(0.18, sustain * p.dec);
      pGain.gain.setValueAtTime(0.0001, now);
      pGain.gain.linearRampToValueAtTime(p.amp * 0.42, now + 0.003);
      pGain.gain.exponentialRampToValueAtTime(0.0001, pEnd);
      osc.connect(pGain);
      pGain.connect(filter);
      if (i === 0) {
        osc.onended = function () {
          _state.activeNotes = Math.max(0, _state.activeNotes - 1);
        };
      }
      osc.start(now);
      osc.stop(pEnd + 0.04);
    }

    /* Tiếng búa nỉ rất nhẹ để tạo cảm giác chạm phím mà không lấn cao độ nốt */
    if (bus.noiseBuf) {
      var hammer = ctx.createBufferSource();
      hammer.buffer = bus.noiseBuf;
      var hFilter = ctx.createBiquadFilter();
      hFilter.type = "bandpass";
      hFilter.frequency.setValueAtTime(Math.min(5400, Math.max(1200, freq * 4.5 + 900)), now);
      hFilter.Q.setValueAtTime(1.8, now);
      var hGain = ctx.createGain();
      hGain.gain.setValueAtTime(0.045 * vel, now);
      hGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
      hammer.connect(hFilter);
      hFilter.connect(hGain);
      hGain.connect(noteGain);
      hammer.start(now);
      hammer.stop(now + 0.03);
    }
  }

  function playNote(note, duration, wave, volume) {
    if (wave === "piano") {
      var vel = typeof volume === "number" ? Math.max(0.12, Math.min(1, volume * 2.4)) : 0.85;
      playPianoNote(note, duration, vel);
      return;
    }
    var ctx = unlockAudio(true);
    if (!ctx) return;
    var bus = _ensureAudioBus(ctx);
    var freq = noteToFreq(note);
    var dur = typeof duration === "number" && duration > 0 ? duration : 0.34;
    var vol = typeof volume === "number" ? Math.max(0.01, Math.min(0.8, volume)) : 0.24;
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = wave || "triangle";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(bus.dry);
    gain.connect(bus.wet);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  function playChord(notes, duration, wave, volume) {
    if (!Array.isArray(notes) || notes.length === 0) return;
    if (wave === "piano") {
      var vel = typeof volume === "number" ? Math.max(0.15, Math.min(0.9, volume)) : 0.72;
      for (var j = 0; j < notes.length; j += 1) {
        (function (n, idx) {
          setTimeout(function () { playPianoNote(n, duration || 1.8, vel); }, idx * 14);
        })(notes[j], j);
      }
      return;
    }
    var perNoteVol = (typeof volume === "number" ? volume : 0.3) / Math.max(1, notes.length * 0.75);
    for (var i = 0; i < notes.length; i += 1) {
      playNote(notes[i], duration || 0.55, wave || "triangle", perNoteVol);
    }
  }

  function playEffect(name) {
    if (name === "nay") {
      playNote("E5", 0.09, "sine", 0.14);
    } else if (name === "diem") {
      playNote("C5", 0.08, "triangle", 0.18);
      setTimeout(function () { playNote("G5", 0.16, "triangle", 0.2); }, 65);
    } else if (name === "va_cham") {
      playNote(130, 0.14, "sawtooth", 0.18);
    } else if (name === "thang") {
      playNote("C5", 0.1, "triangle", 0.18);
      setTimeout(function () { playNote("E5", 0.1, "triangle", 0.18); }, 90);
      setTimeout(function () { playNote("G5", 0.12, "triangle", 0.2); }, 180);
      setTimeout(function () { playNote("C6", 0.28, "triangle", 0.22); }, 280);
    } else {
      playNote("A4", 0.14, "sine", 0.16);
    }
  }

  /* Tự động đánh thức AudioContext trên cả Chrome Android / iOS Safari (dùng sự kiện hoàn tất chạm, không gắn { once: true }) */
  ["touchend", "pointerup", "click", "keydown"].forEach(function (evName) {
    window.addEventListener(evName, function () { unlockAudio(false); }, { capture: true, passive: true });
  });

  var _api = {
    createCanvas: createCanvas,
    clearScreen: clearScreen,
    setFill: setFill,
    setStroke: setStroke,
    setLineWidth: setLineWidth,
    drawCircle: drawCircle,
    drawRect: drawRect,
    drawLine: drawLine,
    drawText: drawText,
    drawPolygon: drawPolygon,
    startLoop: startLoop,
    randomRange: randomRange,
    randomColor: randomColor,
    onCanvasClick: onCanvasClick,
    onCanvasMove: onCanvasMove,
    onKeyPress: onKeyPress,
    unlockAudio: unlockAudio,
    noteToFreq: noteToFreq,
    playPianoNote: playPianoNote,
    playNote: playNote,
    playChord: playChord,
    playEffect: playEffect,
  };
  for (var k in _api) {
    window[k] = _api[k];
  }
})();
`.trim();
