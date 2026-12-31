"use client";
import Image from "next/image";
import { useEffect, useRef } from "react";

/**
 * Dà volume alla foto della scarpa. La foto resta nella pagina (serve a LCP, SEO e lettori di schermo);
 * quando WebGL è pronto una superficie 3D con la stessa immagine prende il suo posto, identica finché è ferma.
 * Nessuna libreria. Si disegna solo quando qualcosa si muove.
 */
const N = 250; // punti per lato della superficie
const DEPTH = 0.2; // spessore massimo rispetto alla lunghezza, come nelle mappe in public/depth
const MAX_Y = 0.62;
const MAX_X = 0.2;

const VERT = `
attribute vec2 uv; uniform sampler2D dep; uniform vec4 rect; uniform vec2 view, rot; uniform float side; varying vec2 t; varying float lit;
float H(vec2 p){ return texture2D(dep, clamp(p, 0., 1.)).r * ${DEPTH.toFixed(2)}; }
vec3 turn(vec3 p){ float a=cos(rot.y), b=sin(rot.y), c=cos(rot.x), d=sin(rot.x); p=vec3(a*p.x+b*p.z, p.y, -b*p.x+a*p.z); return vec3(p.x, c*p.y-d*p.z, d*p.y+c*p.z); }
void main(){
  t = uv; float W = rect.z; float e = .02;
  vec3 p = turn(vec3((uv.x-.5)*W, (.5-uv.y)*rect.w, side*H(uv)*W));
  vec3 n = normalize(vec3((H(uv-vec2(e,0))-H(uv+vec2(e,0)))/(2.*e), (H(uv+vec2(0,e))-H(uv-vec2(0,e)))/(2.*e)*W/rect.w, side));
  vec3 L = normalize(vec3(-.45,.6,.75));
  lit = max(dot(turn(n),L),0.) - max(dot(n,L),0.);
  float D = W*2.4; float w = (D-p.z)/D; vec2 c = vec2(rect.x+W*.5, rect.y+rect.w*.5);
  gl_Position = vec4((c.x/view.x*2.-1.)*w + p.x/view.x*2., (1.-c.y/view.y*2.)*w + p.y/view.y*2., -p.z/D*w, w);
}`;
const FRAG = `
precision mediump float; uniform sampler2D tex; uniform float fringe; varying vec2 t; varying float lit;
void main(){ vec4 c = texture2D(tex, t); if (fringe < .5 ? c.a < .9 : (c.a >= .9 || c.a < .02)) discard; gl_FragColor = vec4(clamp(c.rgb*(1.+lit*.75) + c.a*max(lit,0.)*.05, 0., c.a), c.a); }`;

type Props = { src: string; alt: string; sizes: string; imageClassName: string; align?: "center" | "bottom"; className?: string };

export function Shoe3D({ src, alt, sizes, imageClassName, align = "center", className = "" }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = stage.current, canvas = canvasRef.current, img = host?.querySelector("img");
    if (!host || !canvas || !img) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const abort = new AbortController();
    const { signal } = abort;
    let stop = () => {};

    async function start(host: HTMLDivElement, canvas: HTMLCanvasElement, img: HTMLImageElement) {
      const depth = new window.Image();
      depth.src = src.replace("/cutouts/", "/depth/");
      await Promise.all([img.decode(), depth.decode()]);
      if (signal.aborted) return;
      const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
      if (!gl || gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) < 1) return; // resta la foto

      const program = gl.createProgram();
      for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
      gl.useProgram(program);
      const u = (name: string) => gl.getUniformLocation(program, name);
      const uRect = u("rect"), uView = u("view"), uRot = u("rot"), uSide = u("side"), uFringe = u("fringe");

      const points = new Float32Array(N * N * 2);
      const index = new Uint16Array((N - 1) * (N - 1) * 6);
      for (let y = 0, i = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
        points.set([x / (N - 1), y / (N - 1)], i * 2);
        if (x < N - 1 && y < N - 1) { index.set([i, i + 1, i + N, i + 1, i + N + 1, i + N], k); k += 6; }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(program, "uv");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const texture = (unit: number, name: string, source: HTMLImageElement) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        for (const [p, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, p, v);
        gl.uniform1i(u(name), unit);
      };
      texture(0, "tex", img);
      texture(1, "dep", depth);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      const now = { x: 0, y: calm ? 0 : -1.05 }; // entra girando
      const goal = { x: 0, y: 0 };
      let drag: { id: number; x: number; y: number; from: number } | null = null;
      let frame = 0, last = 0, visible = true, width = 0, height = 0;

      const resize = () => {
        const dpr = Math.min(devicePixelRatio, 2);
        width = canvas.clientWidth; height = canvas.clientHeight;
        canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
        gl.viewport(0, 0, canvas.width, canvas.height);
        // Stesso riquadro che object-fit: contain dà alla foto.
        const s = getComputedStyle(img), px = (v: string) => parseFloat(v) || 0;
        const l = px(s.paddingLeft), t = px(s.paddingTop), w = img.clientWidth - l - px(s.paddingRight), h = img.clientHeight - t - px(s.paddingBottom);
        const k = Math.min(w / img.naturalWidth, h / img.naturalHeight), W = img.naturalWidth * k, H = img.naturalHeight * k;
        gl.uniform4f(uRect, l + (w - W) / 2 - canvas.offsetLeft, t + (align === "bottom" ? h - H : (h - H) / 2) - canvas.offsetTop, W, H);
        gl.uniform2f(uView, width, height);
        wake();
      };
      const draw = (time: number) => {
        frame = 0;
        const dt = Math.min((time - last) / 1000, 0.05); last = time;
        const ease = calm ? 1 : 1 - Math.exp(-dt * (drag ? 22 : 6.5));
        now.x += (goal.x - now.x) * ease; now.y += (goal.y - now.y) * ease;
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform2f(uRot, now.x, now.y);
        // Prima il corpo pieno, poi il contorno sfumato: così il profilo resta liscio.
        for (const fringe of [0, 1]) {
          gl.uniform1f(uFringe, fringe); gl.depthMask(!fringe);
          for (const side of [-1, 1]) { gl.uniform1f(uSide, side); gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0); }
        }
        gl.depthMask(true);
        host.dataset.angle = String(Math.round(now.y * 57.3));
        if (visible && Math.abs(goal.x - now.x) + Math.abs(goal.y - now.y) > 0.002) frame = requestAnimationFrame(draw);
      };
      const wake = () => { if (!frame && visible) { last = performance.now(); frame = requestAnimationFrame(draw); } };
      const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
      const rest = () => { // da ferma segue lo scorrimento della pagina
        const r = host.getBoundingClientRect();
        goal.x = 0; goal.y = calm ? 0 : clamp(-scrollY / (r.height || 1) * 0.7, 0.45);
        wake();
      };

      const on = <K extends keyof WindowEventMap>(t: K, f: (e: WindowEventMap[K]) => void) => window.addEventListener(t, f, { passive: true, signal });
      if (mouse && !calm) on("pointermove", (e) => {
        if (drag || !visible) return;
        const r = host.getBoundingClientRect();
        goal.y = clamp((e.clientX - r.left - r.width / 2) / innerWidth, 1) * 0.75;
        goal.x = clamp((e.clientY - r.top - r.height / 2) / innerHeight, 1) * MAX_X;
        wake();
      });
      if (!calm) on("scroll", () => { if (!drag && visible) rest(); });
      host.addEventListener("pointerdown", (e) => {
        if (e.button) return;
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: now.y };
        host.setPointerCapture(e.pointerId);
      }, { signal });
      host.addEventListener("pointermove", (e) => {
        if (drag?.id !== e.pointerId) return;
        goal.y = clamp(drag.from + (e.clientX - drag.x) / host.clientWidth * 2.2, MAX_Y);
        goal.x = clamp((e.clientY - drag.y) / host.clientHeight * 0.6, MAX_X);
        wake();
      }, { signal });
      const end = (e: PointerEvent) => { if (drag?.id === e.pointerId) { drag = null; rest(); } };
      host.addEventListener("pointerup", end, { signal });
      host.addEventListener("pointercancel", end, { signal });
      canvas.addEventListener("webglcontextlost", () => { delete host.dataset.ready; }, { signal }); // torna la foto

      const ro = new ResizeObserver(resize);
      ro.observe(host);
      const io = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; wake(); });
      io.observe(host);
      resize();
      cancelAnimationFrame(frame); draw(performance.now());
      host.dataset.ready = "true";
      stop = () => { ro.disconnect(); io.disconnect(); cancelAnimationFrame(frame); gl.getExtension("WEBGL_lose_context")?.loseContext(); };
    }

    start(host, canvas, img).catch(() => {}); // qualunque problema: resta la foto
    return () => { abort.abort(); stop(); };
  }, [src, align]);

  return (
    <div ref={stage} className={`shoe3d absolute inset-0 ${className}`} data-testid="shoe-3d">
      <span aria-hidden className="shoe3d-shadow" />
      <Image src={src} alt={alt} fill priority quality={82} sizes={sizes} draggable={false} className={imageClassName} />
      <canvas ref={canvasRef} aria-hidden />
    </div>
  );
}
