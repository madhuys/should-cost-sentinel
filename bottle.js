/* A bottle made of thin turning layers, one colour for each part of the cost. Drawn with plain WebGL. */
const BANDS = [["Material", 0, .4, [201, 58, 16]], ["Conversion", .4, .615, [47, 111, 181]], ["Packaging", .615, .725, [192, 130, 0]], ["Freight", .725, .862, [35, 122, 71]], ["Margin", .862, 1.01, [122, 79, 163]]];
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const half = (y) => y > .885 ? .098 : y > .855 ? .07 : .218 - .02 * Math.sin(Math.PI * smooth(.12, .6, y)) - .148 * smooth(.66, .85, y) - .016 * (1 - smooth(0, .045, y));
const N = 68, SEG = 56, TALL = 1.02, CAM = { pitch: .27, far: 3.1, f: 3.75 };

export default function bottle(canvas, tags, floor) {
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true }), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const S = { fill: 1, aim: 1, shake: 0, open: 0, px: 0, py: 0, tx: 0, ty: 0 }, none = { fill() {}, no() {}, async leave() {}, stop() {} };
  if (!gl) return none;
  const data = [];
  for (let k = 0; k < N; k++) {
    const y0 = k / N, y1 = (k + .74) / N, mid = (k + .5) / N, r = half(mid), band = BANDS.findIndex((b) => mid < b[2]), round = 2 + 2.1 * (1 - smooth(.68, .84, mid));
    const deep = r * (1 - .2 * (1 - smooth(.68, .84, mid)));
    const at = (n) => { const a = n / SEG * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), q = 2 / round; return [Math.sign(c) * Math.abs(c) ** q * r, Math.sign(s) * Math.abs(s) ** q * deep]; };
    const nor = (n) => { const [x, z] = at(n), a = Math.sign(x) * Math.abs(x / r) ** (round - 1) / r, b = Math.sign(z) * Math.abs(z / deep) ** (round - 1) / deep, l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
    const put = (x, y, z, nx, ny, nz, e) => data.push(x, y, z, nx, ny, nz, k, band, e);
    for (let n = 0; n < SEG; n++) {
      const [a, b] = [at(n), at(n + 1)], [p, q] = [nor(n), nor(n + 1)];
      const V = [[a, y0, p, 0], [b, y0, q, 0], [b, y1, q, 1], [a, y0, p, 0], [b, y1, q, 1], [a, y1, p, 1]]; for (const [v, y, m, e] of V) put(v[0], y, v[1], m[0], 0, m[1], e);
      put(0, y1, 0, 0, 1, 0, 0); put(a[0], y1, a[1], 0, 1, 0, 1); put(b[0], y1, b[1], 0, 1, 0, 1);
    }
  }
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, `
    attribute vec3 p, n; attribute vec3 w; uniform float t, shake, open, into, aspect, yaw, pitch; varying vec3 N, V; varying vec3 W;
    void main() {
      float k = w.x, h = k / ${N}.0, a = t * .32 + sin(t * .55 + h * 5.2) * .42 + yaw + h * open * 5.0, c = cos(a), s = sin(a);
      float come = clamp((into - h * 1.1) / .55, 0.0, 1.0); come = 1.0 - pow(1.0 - come, 3.0);
      vec3 q = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c), m = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
      q.x += sin(k * 1.9 + t * 46.0) * shake * .055; q.y += (1.0 - come) * .5 + (h - .42) * open * 2.6; q.xz *= mix(.5, 1.0, come) * (1.0 + open * .7);
      q.y = (q.y - .5) * ${TALL};
      float cp = cos(pitch), sp = sin(pitch); vec3 e = vec3(q.x, q.y * cp - q.z * sp, q.y * sp + q.z * cp - ${CAM.far});
      N = vec3(m.x, m.y * cp - m.z * sp, m.y * sp + m.z * cp); V = -e; W = vec3(h, w.y, w.z);
      gl_Position = vec4(e.x * ${CAM.f} / aspect, e.y * ${CAM.f}, (-e.z - 2.0) * -e.z * .4, -e.z);
      if (come <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `
    precision highp float; varying vec3 N, V, W; uniform float fill, open; uniform vec3 band[5];
    void main() {
      vec3 n = normalize(N), v = normalize(V), l = normalize(vec3(-.55, .75, .62)), b = W.y < .5 ? band[0] : W.y < 1.5 ? band[1] : W.y < 2.5 ? band[2] : W.y < 3.5 ? band[3] : band[4];
      float d = max(dot(n, l), 0.0), up = smoothstep(.5, .9, N.y), rim = pow(1.0 - max(dot(n, v), 0.0), 3.0), hi = pow(max(dot(reflect(-l, n), v), 0.0), 26.0);
      vec3 c = b * (.60 + .62 * d) + rim * .16 + hi * .34; c = mix(c, mix(c, vec3(1.0), .20), up); c *= mix(mix(.72, 1.0, W.z), mix(.5, 1.0, W.z), up);
      float on = smoothstep(W.x - .012, W.x + .012, fill * 1.03); c = mix(mix(vec3(.80, .785, .75), vec3(.9, .885, .86), d), c, on);
      float a = 1.0 - smoothstep(.45, 1.0, open); gl_FragColor = vec4(c * a, a);
    }`));
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return none; } gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  ["p", "n", "w"].forEach((name, i) => { const a = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 36, i * 12); });
  const u = Object.fromEntries(["t", "shake", "open", "into", "aspect", "yaw", "pitch", "fill", "band"].map((k) => [k, gl.getUniformLocation(prog, k)]));
  gl.uniform3fv(u.band, BANDS.flatMap((b) => b[3].map((v) => (v / 255)))); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  tags.replaceChildren(...BANDS.map(([name]) => Object.assign(document.createElement("span"), { textContent: name })));
  function size() {
    const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); canvas.width = r.width * d; canvas.height = r.height * d; gl.viewport(0, 0, canvas.width, canvas.height); S.aspect = r.width / r.height;
    [...tags.children].forEach((el, i) => { const y = (Math.min(1, (BANDS[i][1] + BANDS[i][2]) / 2) - .5) * TALL, z = CAM.far - y * Math.sin(CAM.pitch), sy = y * Math.cos(CAM.pitch) * CAM.f / z, sx = (half((BANDS[i][1] + BANDS[i][2]) / 2) + .045) * CAM.f / z / S.aspect; el.style.top = (1 - sy) / 2 * 100 + "%"; el.style.left = (1 + sx) / 2 * 100 + "%"; });
    const z = CAM.far + .5 * TALL * Math.sin(CAM.pitch), low = -.5 * TALL * Math.cos(CAM.pitch) * CAM.f / z; floor.style.top = (1 - low) / 2 * 100 + "%"; floor.style.width = .8 * CAM.f / z / S.aspect * 50 + "%"; floor.style.height = .21 * CAM.f / z * 50 + "%";
    if (still) draw(9);
  }
  const t0 = performance.now(); let going = true, frame = 0;
  function draw(t) {
    S.fill += (S.aim - S.fill) * .09; S.px += (S.tx - S.px) * .06; S.py += (S.ty - S.py) * .06; S.shake *= .93;
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(u.t, t); gl.uniform1f(u.shake, S.shake); gl.uniform1f(u.open, S.open); gl.uniform1f(u.into, still ? 9 : t * .95); gl.uniform1f(u.aspect, S.aspect); gl.uniform1f(u.yaw, .5 + S.px * .5); gl.uniform1f(u.pitch, CAM.pitch + S.py * .09); gl.uniform1f(u.fill, still ? S.aim : S.fill);
    gl.drawArrays(gl.TRIANGLES, 0, data.length / 9);
  }
  const loop = () => { if (!going) return; if (!document.hidden) draw((performance.now() - t0) / 1000); frame = requestAnimationFrame(loop); };
  const move = (e) => { S.tx = e.clientX / innerWidth * 2 - 1; S.ty = e.clientY / innerHeight * 2 - 1; };
  addEventListener("resize", size); size(); if (!still) { addEventListener("pointermove", move); loop(); } setTimeout(() => tags.classList.add("on"), still ? 0 : 1500);
  return {
    fill(v) { S.aim = v; if (still) draw(9); },
    no() { S.aim = 1; if (!still) S.shake = 1; else draw(9); },
    leave: () => still ? Promise.resolve() : new Promise((done) => { const s = performance.now(); (function go() { const x = Math.min(1, (performance.now() - s) / 850); S.open = x * x * (3 - 2 * x); x < 1 ? setTimeout(go, 12) : done(); })(); }),
    stop() { going = false; cancelAnimationFrame(frame); removeEventListener("resize", size); removeEventListener("pointermove", move); gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
