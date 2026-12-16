/* Fabrique la vidéo du tirage (MP4 H.264, 720 x 1280) directement sur le téléphone, sans serveur. */
const W = 720, H = 1280, FPS = 30, INK = "#2a0f3d";
const loadScript = src => new Promise((ok, ko) => {
  const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = ko; document.head.append(s);
});

async function pickConfig() {
  if (!("VideoEncoder" in window)) return null;
  for (const codec of window.TEST_CODECS || ["avc1.4d001f", "avc1.42001f", "avc1.42e01f", "avc1.4d0028", "avc1.420028"]) {
    const c = { codec, width: W, height: H, bitrate: 2500000, framerate: FPS };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch (e) {}
  }
  return null;
}

/* items : [{who, name, hex}] ; wheel : [hex] ; renvoie un File, ou null si annulé */
async function makeVideo(items, wheel, onProgress, cancelled) {
  const config = await pickConfig();
  if (!config) throw new Error("unsupported");
  if (!window.Mp4Muxer) await loadScript("mp4-muxer.js");
  await Promise.all([document.fonts.load("800 60px Unbounded"), document.fonts.load("600 40px Onest")]);

  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const x = cv.getContext("2d");
  const on = hex => lum(hex) < .2 ? "#ffffff" : "#1c0a29";
  const ease = t => 1 - (1 - t) ** 3, clamp = t => Math.max(0, Math.min(1, t));
  const bg = c => { x.fillStyle = c; x.fillRect(0, 0, W, H); };
  // Une ligne, réduite puis coupée si elle est trop longue.
  function line(t, cx, y, size, font, weight, color, max = W - 80, align = "center") {
    x.textAlign = align; x.textBaseline = "middle"; x.fillStyle = color;
    const set = s => x.font = `${weight} ${s}px ${font}, sans-serif`;
    set(size);
    const s = Math.max(size * .5, Math.min(size, size * max / x.measureText(t).width)); set(s);
    if (x.measureText(t).width > max + 1) { const a = [...t]; while (a.length && x.measureText(a.join("") + "…").width > max) a.pop(); t = a.join("") + "…"; }
    x.fillText(t, cx, y);
  }
  function disc(cx, cy, r, rot) {
    const a = 2 * Math.PI / wheel.length;
    wheel.forEach((c, i) => {
      x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, r, rot - Math.PI / 2 + i * a, rot - Math.PI / 2 + (i + 1) * a);
      x.fillStyle = c; x.fill();
    });
    x.strokeStyle = INK; x.lineWidth = 4;
    x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke();
    x.beginPath(); x.arc(cx, cy, r * .32, 0, 7); x.fillStyle = "#fff"; x.fill(); x.stroke();
  }

  // Durées en secondes : on accélère s'il y a beaucoup de monde.
  const intro = 1.8, each = Math.max(1.8, Math.min(3.4, 50 / items.length)), PER = 10;
  const pages = []; for (let i = 0; i < items.length; i += PER) pages.push(items.slice(i, i + PER));
  const listT = 4, total = intro + each * items.length + listT * pages.length;

  function draw(t) {
    if (t < intro) {
      bg("#fff"); disc(W / 2, 480, 290, t * .9);
      line("Colors Party", W / 2, 900, 82, "Unbounded", 800, INK);
      line("Apéro et tenue dans ta couleur", W / 2, 980, 36, "Onest", 500, INK);
      return;
    }
    t -= intro;
    const k = Math.floor(t / each);
    if (k < items.length) {
      const it = items[k], u = (t - k * each) / each, spin = .48;
      const a = 2 * Math.PI / wheel.length, stop = 2 * Math.PI * 3 - (wheel.indexOf(it.hex) + .5) * a;
      bg("#fff");
      line(it.who, W / 2, 260, 60, "Unbounded", 800, INK);
      disc(W / 2, 700, 290, stop * ease(clamp(u / spin)));
      x.beginPath(); x.moveTo(W / 2 - 28, 378); x.lineTo(W / 2 + 28, 378); x.lineTo(W / 2, 428); x.closePath(); x.fillStyle = INK; x.fill();
      const f = clamp((u - spin - .05) / .16);
      if (f > 0) {
        x.save(); x.beginPath(); x.arc(W / 2, 700, ease(f) * 1000, 0, 7); x.clip();
        bg(it.hex);
        line(it.who, W / 2, 530, 50, "Onest", 600, on(it.hex));
        line(it.name, W / 2, 650, 130, "Unbounded", 900, on(it.hex));
        x.restore();
      }
      return;
    }
    const page = pages[Math.min(pages.length - 1, Math.floor((t - items.length * each) / listT))];
    bg("#fff");
    line("Colors Party", W / 2, 90, 60, "Unbounded", 800, INK);
    const h = Math.min(170, (H - 180) / page.length);
    page.forEach((it, i) => {
      const y = 180 + i * h;
      x.fillStyle = it.hex; x.fillRect(0, y, W, h + 1);
      x.fillStyle = "rgba(42,15,61,.25)"; x.fillRect(0, y, W, 2);
      line(it.name, 40, y + h * .36, 42, "Unbounded", 800, on(it.hex), W - 80, "left");
      line(it.who, 40, y + h * .72, 32, "Onest", 600, on(it.hex), W - 80, "left");
    });
    x.fillStyle = "rgba(42,15,61,.25)"; x.fillRect(0, 180 + page.length * h, W, 2);
  }

  const muxer = new Mp4Muxer.Muxer({
    target: new Mp4Muxer.ArrayBufferTarget(), fastStart: "in-memory",
    video: { codec: config.codec.startsWith("avc") ? "avc" : "vp9", width: W, height: H, frameRate: FPS }
  });
  let failed = null;
  const enc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: e => failed = e });
  enc.configure(config);
  const n = Math.round(total * FPS), pause = () => new Promise(r => setTimeout(r));
  try {
    for (let i = 0; i < n; i++) {
      if (cancelled()) return null;
      draw(i / FPS);
      const frame = new VideoFrame(cv, { timestamp: i * 1e6 / FPS, duration: 1e6 / FPS });
      enc.encode(frame, { keyFrame: i % 60 === 0 }); frame.close();
      if (i % 6 === 0) { onProgress(i / n); await pause(); }
      while (enc.encodeQueueSize > 8 && !failed) await pause();
      if (failed) throw failed;
    }
    await enc.flush();
    if (failed) throw failed;
  } finally { if (enc.state !== "closed") enc.close(); }
  if (cancelled()) return null;
  muxer.finalize();
  return new File([muxer.target.buffer], "colors-party.mp4", { type: "video/mp4" });
}
