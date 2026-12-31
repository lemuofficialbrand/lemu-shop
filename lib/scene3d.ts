/**
 * Piccolo motore 3D del negozio, senza librerie: una telecamera vera, scarpe con volume, ombra sul fondo,
 * pezzetti che volano davanti e dietro, polvere. Ciò che è lontano dal piano di fuoco si sfoca.
 */
const DEPTH = 0.2; // spessore massimo rispetto alla lunghezza, come nelle mappe in public/depth
const PAD = 0.12; // margine attorno alla foto, per lasciare posto alla sfocatura

const TURN = `vec3 turn(vec3 p, vec2 r){ float a=cos(r.y), b=sin(r.y), c=cos(r.x), d=sin(r.x); p=vec3(a*p.x+b*p.z, p.y, -b*p.x+a*p.z); return vec3(p.x, c*p.y-d*p.z, d*p.y+c*p.z); }`;
const PROJECT = `uniform vec2 view, cam; uniform float D;
vec4 project(vec2 c, vec3 p){ float w=(D-p.z)/D; vec2 q=vec2(c.x-cam.x+p.x, cam.y-c.y+p.y); vec2 o=vec2(cam.x/view.x*2.-1., 1.-cam.y/view.y*2.); return vec4(o*w+q/view*2., -p.z/(D*4.)*w, w); }`;

const SHOE_V = `
attribute vec2 uv; uniform sampler2D dep; uniform vec2 centre, size, rot; uniform float side, amp, z; varying vec2 t; varying vec3 n, n0;
${TURN} ${PROJECT}
float H(vec2 p){ vec2 k=step(vec2(0.),p)*step(p,vec2(1.)); return texture2D(dep, clamp(p,0.,1.)).r*k.x*k.y*${DEPTH.toFixed(2)}*amp; }
void main(){
  t = uv; float e=.02, h=H(uv);
  n0 = normalize(vec3((H(uv-vec2(e,0))-H(uv+vec2(e,0)))/(2.*e), (H(uv+vec2(0,e))-H(uv-vec2(0,e)))/(2.*e)*size.x/size.y, side)); n = turn(n0, rot);
  vec3 p = turn(vec3((uv.x-.5)*size.x, (.5-uv.y)*size.y, side*h*size.x), rot);
  gl_Position = project(centre, p+vec3(0,0,z));
}`;
const SHOE_F = `
precision highp float; uniform sampler2D tex, dep; uniform float pass, blur, asp, fog, rim; uniform vec2 px, light; uniform vec3 fogColor; varying vec2 t; varying vec3 n, n0;
vec4 tap(vec2 p){ vec2 k=step(vec2(0.),p)*step(p,vec2(1.)); return texture2D(tex, clamp(p,0.,1.))*k.x*k.y; }
float soft(vec2 p){ vec2 k=step(vec2(0.),p)*step(p,vec2(1.)); return smoothstep(.0,.3,texture2D(dep, clamp(p,0.,1.)).r)*k.x*k.y; }
float lum(vec4 c){ return dot(c.rgb, vec3(.3,.59,.11)); }
void main(){
  if (pass > 1.5) { float s=0.; for (int i=0;i<16;i++){ float f=float(i); s+=soft(t+vec2(cos(f*2.4),sin(f*2.4)*asp)*sqrt((f+.5)/16.)*blur); } gl_FragColor=vec4(0.,0.,0.,s/16.*fog); return; }
  vec4 c = tap(t);
  if (blur > .001) { for (int i=0;i<14;i++){ float f=float(i); c+=tap(t+vec2(cos(f*2.4),sin(f*2.4)*asp)*sqrt((f+.5)/14.)*blur); } c/=15.; }
  if (pass < .5 ? c.a < .9 : (c.a >= .9 || c.a < .01)) discard;
  // La trama della pelle prende luce: il rilievo fine si ricava dalla foto.
  vec3 g = blur > .001 ? vec3(0.) : vec3(lum(tap(t-vec2(px.x,0.)))-lum(tap(t+vec2(px.x,0.))), lum(tap(t+vec2(0.,px.y)))-lum(tap(t-vec2(0.,px.y))), 0.)*.9*c.a;
  vec3 a = normalize(n+g), b = normalize(n0+g), L = normalize(vec3(light, .8)), R = normalize(L+vec3(0,0,1)), L0 = normalize(vec3(-.45,.6,.75));
  float lit = max(dot(a,L),0.)-max(dot(b,L0),0.);
  float shine = max(pow(max(dot(a,R),0.),36.)-pow(max(dot(b,normalize(L0+vec3(0,0,1))),0.),36.)*.6, 0.);
  vec3 o = c.rgb*(1.+lit*.95) + c.a*vec3(1.,.95,.88)*shine*.3 + c.a*vec3(1.,.62,.36)*pow(1.-abs(a.z),2.)*max(dot(a,vec3(.75,.65,0.)),0.)*rim;
  gl_FragColor = vec4(clamp(mix(o, fogColor*c.a, fog), 0., c.a), c.a);
}`;
const CHIP_V = `
attribute vec2 q; attribute vec3 c; attribute vec4 r; attribute vec2 s, m; uniform vec2 centre, rot; uniform float W, time, burst; varying vec2 v, tuv; varying float lit, far, shape, dyed;
${TURN} ${PROJECT}
void main(){
  v=q; tuv=m; shape=r.w; dyed=step(.45,r.x);
  vec3 drift=vec3(sin(time*.31+r.x*6.)*.02, sin(time*.43+r.y*6.)*.035, sin(time*.27+r.z*6.)*.03);
  vec3 o=turn(c*burst+drift*burst, rot*vec2(.8)); // girando la scarpa si vede chi sta davanti e chi dietro
  vec2 a=vec2(sin(r.x*40.+time*(.25+r.y*.5)), sin(r.z*40.+time*(.25+r.x*.5)))*vec2(.95,1.05)+(1.-burst)*4.;
  vec3 p=turn(vec3(q.x*s.x, q.y*s.y, (q.x*q.x-.5)*s.x*.45), a); vec3 n=turn(normalize(vec3(-q.x*.8,0.,1.)), a);
  lit=abs(dot(n, normalize(vec3(-.45,.6,.75)))); far=clamp(abs(o.z)*1.5-.12, 0., 1.);
  gl_Position=project(centre, (o+p*burst)*W);
}`;
const CHIP_F = `
precision mediump float; uniform sampler2D tex; uniform vec3 accent; varying vec2 v, tuv; varying float lit, far, shape, dyed;
void main(){
  float d = shape<.4 ? length(v)-1. : shape<.62 ? abs(length(v)-.68)-.3 : max(abs(v.x),abs(v.y))-1.; if (shape>=.62) d=length(max(abs(v)-vec2(.55),0.))-.45;
  float e=mix(.05,.34,far); float a=smoothstep(e,-e,d); if (a<.01) discard;
  vec3 c=mix(texture2D(tex, tuv+v*.02).rgb*1.35+.04, accent, dyed)*(.5+.65*lit); a*=1.-.3*far; gl_FragColor=vec4(min(c,1.)*a, a);
}`;
const DUST_V = `
attribute vec4 d; uniform float time, dpr, travel; varying float a; ${PROJECT}
void main(){ vec3 p=vec3((d.x-.5)*view.x*1.6+sin(time*.2+d.w*9.)*14., (fract(d.y+time*.006*(d.w+.3))-.5)*view.y*1.5, (fract(d.z+travel)*2.6-1.9)*D*.42); gl_Position=project(view*.5, p); float f=abs(p.z)/D; gl_PointSize=(1.5+d.w*2.5+f*9.)/gl_Position.w*dpr; a=(.25+.6*d.w)*(1.-min(f*1.05,.85)); }`;
const DUST_F = `precision mediump float; varying float a; void main(){ float k=smoothstep(.5,.1,length(gl_PointCoord-.5))*a; gl_FragColor=vec4(vec3(1.,.82,.62)*k, k*.6); }`;

export type Pose = { x: number; y: number; w: number; h: number; z?: number; rx: number; ry: number; blur?: number; fog?: number; rim?: number };
export type Shoe = { tex: WebGLTexture; dep: WebGLTexture; px: [number, number]; chips: WebGLBuffer; count: number; behind: number };

const bitmap = (source: HTMLImageElement | Blob) => createImageBitmap(source, { premultiplyAlpha: "premultiply" });
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

export function createScene(canvas: HTMLCanvasElement, detail: number) {
  const context = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!context || context.getParameter(context.MAX_VERTEX_TEXTURE_IMAGE_UNITS) < 1) return null; // resta la foto
  const gl = context;
  // Senza scheda grafica disegna il processore: niente movimento continuo, da subito.
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  if (info && /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))) strain.level = 2;

  const program = (v: string, f: string) => {
    const p = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "shader");
    const names = new Map<string, WebGLUniformLocation | null>();
    return { p, u: (n: string) => { if (!names.has(n)) names.set(n, gl.getUniformLocation(p, n)); return names.get(n)!; } };
  };
  const buffer = (data: Float32Array | Uint16Array, target: number = gl.ARRAY_BUFFER) => { const b = gl.createBuffer()!; gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
  const attributes = (p: WebGLProgram, b: WebGLBuffer, list: [string, number][]) => {
    for (let i = 0; i < 5; i++) gl.disableVertexAttribArray(i);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    const stride = list.reduce((s, [, n]) => s + n, 0) * 4;
    let at = 0;
    for (const [name, n] of list) { const l = gl.getAttribLocation(p, name); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride, at); } at += n * 4; }
  };

  const shoe = program(SHOE_V, SHOE_F), chip = program(CHIP_V, CHIP_F), dust = program(DUST_V, DUST_F);
  const N = detail, points = new Float32Array(N * N * 2), index = new Uint16Array((N - 1) * (N - 1) * 6);
  for (let y = 0, i = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    points.set([(x / (N - 1)) * (1 + 2 * PAD) - PAD, (y / (N - 1)) * (1 + 2 * PAD) - PAD], i * 2);
    if (x < N - 1 && y < N - 1) { index.set([i, i + 1, i + N, i + 1, i + N + 1, i + N], k); k += 6; }
  }
  const quad = buffer(new Float32Array([-PAD, -PAD, 1 + PAD, -PAD, -PAD, 1 + PAD, 1 + PAD, -PAD, 1 + PAD, 1 + PAD, -PAD, 1 + PAD]));
  const grid = buffer(points), order = buffer(index, gl.ELEMENT_ARRAY_BUFFER);
  const rnd = seeded(77), motes = buffer(Float32Array.from({ length: 90 * 4 }, rnd));
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let width = 1, height = 1, dpr = 1, D = 1000, camX = 0, camY = 0;
  const camera = (s: ReturnType<typeof program>) => { gl.useProgram(s.p); gl.uniform2f(s.u("view"), width, height); gl.uniform2f(s.u("cam"), camX, camY); gl.uniform1f(s.u("D"), D); };
  const bind = (unit: number, t: WebGLTexture) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const texture = (source: ImageBitmap) => {
    const t = gl.createTexture()!; bind(0, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    for (const [p, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, p, v);
    return t;
  };
  const CHIP = [["q", 2], ["c", 3], ["r", 4], ["s", 2], ["m", 2]] as [string, number][];

  /** Pezzetti tagliati dalla pelle di quella scarpa: il colore è preso dalla sua foto. */
  function chipsFor(dep: ImageBitmap) {
    const small = document.createElement("canvas"); small.width = small.height = 24;
    const ctx = small.getContext("2d")!; ctx.drawImage(dep, 0, 0, 24, 24);
    const map = ctx.getImageData(0, 0, 24, 24).data;
    const solid = Array.from({ length: 576 }, (_, i) => i).filter((i) => map[i * 4]! > 110);
    const random = seeded(4021), out: number[] = [];
    const chips = Array.from({ length: 26 }, (_, i) => {
      const angle = (i / 26) * Math.PI * 2 + random() * 0.3, radius = 0.42 + random() * 0.2, front = i % 3 === 0;
      const at = solid[Math.floor(random() * solid.length)] ?? 300, w = 0.017 + random() * 0.017, shape = random();
      return { c: [Math.cos(angle) * radius, Math.sin(angle) * radius * 0.86, front ? 0.22 + random() * 0.5 : -0.12 - random() * 0.75], r: [random(), random(), random(), shape], s: [shape >= 0.62 ? w * 1.7 : w, shape >= 0.62 ? w * 0.7 : w], m: [((at % 24) + 0.5) / 24, (Math.floor(at / 24) + 0.5) / 24] };
    }).sort((a, b) => a.c[2]! - b.c[2]!);
    for (const { c, r, s, m } of chips) for (let k = 0; k < 6; k++) {
      const x0 = -1.35 + k * 0.45, x1 = x0 + 0.45;
      for (const [x, y] of [[x0, -1.35], [x1, -1.35], [x0, 1.35], [x1, -1.35], [x1, 1.35], [x0, 1.35]]) out.push(x!, y!, ...c, ...r, ...s, ...m);
    }
    return { chips: buffer(new Float32Array(out)), count: out.length / 13, behind: chips.filter((c) => c.c[2]! < 0).length * 36 };
  }

  return {
    async load(photo: HTMLImageElement, dep: string): Promise<Shoe> {
      const [a, b] = await Promise.all([bitmap(photo), fetch(dep).then((r) => r.blob()).then(bitmap)]);
      return { tex: texture(a), dep: texture(b), px: [1.2 / a.width, 1.2 / a.height], ...chipsFor(b) };
    },
    resize(ratio: number, camera?: [number, number, number]) {
      dpr = ratio; width = canvas.clientWidth; height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      [camX, camY, D] = camera ?? [width / 2, height / 2, Math.max(width, height) * 1.3];
      return { width, height };
    },
    clear() { gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); },
    shoe(s: Shoe, p: Pose, light: [number, number], fogColor: [number, number, number] = [0, 0, 0]) {
      camera(shoe); attributes(shoe.p, grid, [["uv", 2]]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
      bind(0, s.tex); bind(1, s.dep);
      const u = shoe.u;
      gl.uniform1i(u("tex"), 0); gl.uniform1i(u("dep"), 1); gl.uniform1f(u("amp"), 1);
      gl.uniform2f(u("centre"), p.x, p.y); gl.uniform2f(u("size"), p.w, p.h); gl.uniform2f(u("rot"), p.rx, p.ry); gl.uniform1f(u("z"), p.z ?? 0);
      gl.uniform1f(u("blur"), p.blur ?? 0); gl.uniform1f(u("asp"), p.w / p.h); gl.uniform1f(u("fog"), p.fog ?? 0); gl.uniform1f(u("rim"), p.rim ?? 0);
      gl.uniform2f(u("px"), ...s.px); gl.uniform2f(u("light"), ...light); gl.uniform3f(u("fogColor"), ...fogColor);
      // Prima il corpo pieno, poi il contorno sfumato: così il profilo resta liscio.
      for (const pass of [0, 1]) {
        gl.uniform1f(u("pass"), pass); gl.depthMask(!pass);
        for (const side of [-1, 1]) { gl.uniform1f(u("side"), side); gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0); }
      }
      gl.depthMask(true);
    },
    /** Ombra sul fondo: la sagoma sfocata, più indietro della scarpa. */
    shadow(s: Shoe, p: Pose, strength: number) {
      camera(shoe); attributes(shoe.p, quad, [["uv", 2]]);
      bind(0, s.tex); bind(1, s.dep);
      const u = shoe.u;
      gl.uniform1i(u("tex"), 0); gl.uniform1i(u("dep"), 1); gl.uniform1f(u("amp"), 0); gl.uniform1f(u("side"), 1); gl.uniform1f(u("pass"), 2);
      gl.uniform2f(u("centre"), p.x, p.y); gl.uniform2f(u("size"), p.w, p.h); gl.uniform2f(u("rot"), p.rx, p.ry); gl.uniform1f(u("z"), p.z ?? 0);
      gl.uniform1f(u("blur"), p.blur ?? 0.09); gl.uniform1f(u("asp"), p.w / p.h); gl.uniform1f(u("fog"), strength);
      gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.depthMask(true);
    },
    chips(s: Shoe, p: Pose, time: number, burst: number, accent: [number, number, number], front: boolean) {
      camera(chip); attributes(chip.p, s.chips, CHIP); bind(0, s.tex);
      const u = chip.u;
      gl.uniform1i(u("tex"), 0); gl.uniform3f(u("accent"), ...accent); gl.uniform2f(u("centre"), p.x, p.y); gl.uniform2f(u("rot"), p.rx, p.ry); gl.uniform1f(u("W"), p.w); gl.uniform1f(u("time"), time); gl.uniform1f(u("burst"), burst);
      gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, front ? s.behind : 0, front ? s.count - s.behind : s.behind); gl.depthMask(true);
    },
    dust(time: number, travel: number) {
      camera(dust); attributes(dust.p, motes, [["d", 4]]);
      gl.uniform1f(dust.u("time"), time); gl.uniform1f(dust.u("dpr"), dpr); gl.uniform1f(dust.u("travel"), travel);
      gl.depthMask(false); gl.drawArrays(gl.POINTS, 0, 90); gl.depthMask(true);
    },
    destroy() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}

/**
 * Se il dispositivo fatica: 1 = risoluzione più bassa, 2 = niente movimento continuo (la scarpa si muove solo se la tocchi).
 * Il giudizio vale per tutta la visita, così la scena successiva parte già leggera.
 */
export const strain = { level: 0 };
export function pacer(onChange: () => void) {
  let spent = 0, seen = 0, warm = 8; // i primi fotogrammi sono sempre lenti: la pagina si sta ancora caricando
  return (dt: number) => {
    if (strain.level > 1 || dt <= 0 || dt > 3 || warm-- > 0) return;
    spent += dt; seen++;
    const mean = spent / seen;
    if (seen >= 6 && mean > 0.11) { strain.level = 2; onChange(); }
    else if (seen >= 24) { if (mean > 0.032) { strain.level++; onChange(); } spent = seen = 0; }
  };
}
