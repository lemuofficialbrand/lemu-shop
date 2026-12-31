"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { cutout } from "@/lib/fields";
import { money } from "@/lib/money";
import { createScene, pacer, strain, type Pose, type Shoe } from "@/lib/scene3d";
import type { HeroShoe } from "./hero";

/**
 * Una scena che si muove con lo scorrimento: la prima scarpa arriva da lontano, sfocata, nel buio;
 * poi le altre si aprono da dietro, ognuna a una distanza diversa. Alla fine compaiono titolo e link.
 */
const FOG: [number, number, number] = [0.125, 0.03, 0.05];
// Posto finale di ogni scarpa: centro (frazioni dello schermo), larghezza, distanza, giro.
const WIDE = [[0.52, 0.62, 0.36, 0.12, 0.3], [0.8, 0.32, 0.25, -0.3, -0.42], [0.81, 0.76, 0.27, 0.16, -0.5], [0.5, 0.2, 0.25, -0.75, 0.45]] as const;
const TALL = [[0.35, 0.51, 0.54, 0.1, 0.3], [0.77, 0.36, 0.42, -0.3, -0.42], [0.7, 0.655, 0.44, 0.12, -0.45], [0.2, 0.31, 0.42, -0.75, 0.45]] as const;
const span = (p: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (p - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function DepthScene({ shoes }: { shoes: HeroShoe[] }) {
  const root = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = root.current, canvas = canvasRef.current;
    if (!host || !canvas) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const abort = new AbortController();
    let stop = () => {}, frame = 0, visible = false, loaded = false, p = calm ? 1 : 0, last = 0;
    let scene: ReturnType<typeof createScene> = null;
    let view = { width: 1, height: 1 }, models: Shoe[] = [];
    const pointer = { x: 0, y: 0, nx: 0, ny: 0 };

    const progress = () => { const r = host.getBoundingClientRect(); return calm ? 1 : Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - innerHeight))); };
    const resize = () => { if (scene) { view = scene.resize(strain.level ? 1 : Math.min(devicePixelRatio, 2)); wake(); } };
    const pace = pacer(resize);

    const draw = (time: number) => {
      frame = 0;
      const dt = Math.max(0, Math.min((time - last) / 1000, strain.level > 1 ? 0.25 : 0.05)), alive = !calm && strain.level < 2 && !document.querySelector("dialog[open]");
      if (alive && loaded) pace((time - last) / 1000);
      last = time;
      const target = progress();
      p += (target - p) * (calm ? 1 : 1 - Math.exp(-dt * 7));
      pointer.nx += (pointer.x - pointer.nx) * 0.06; pointer.ny += (pointer.y - pointer.ny) * 0.06;
      host.style.setProperty("--p", p.toFixed(4));
      host.dataset.step = p > 0.66 ? "2" : p > 0.3 ? "1" : "0";
      if (scene && loaded) {
        const t = alive ? time / 1000 : 0, { width, height } = view, tall = width < 900, spots = tall ? TALL : WIDE, base = Math.min(width, tall ? height * 0.7 : height * 1.7);
        const arrive = span(p, 0, 0.38), open = span(p, 0.38, 0.74);
        const poses = models.map((_, i): Pose => {
          const [x, y, w, z, ry] = spots[i % spots.length]!, sway = Math.sin(t * 0.6 + i * 1.7), img = host.querySelectorAll("img")[i]!;
          const W = base * w, H = W * img.naturalHeight / img.naturalWidth;
          const go = i ? span(p, 0.36 + i * 0.04, 0.64 + i * 0.04) : open;
          const cx = tall ? 0.5 : 0.62, cy = tall ? 0.58 : 0.52, grow = i ? mix(0.7, 1, go) : mix(1.32, 1, open);
          const dist = i ? mix(-1.6, z, go) : mix(mix(-3.4, 0.35, arrive), z, open);
          return {
            x: width * mix(cx, x, go) + pointer.nx * 26 * dist, y: height * mix(cy, y, go) + pointer.ny * 18 * dist + sway * W * 0.018,
            w: W * grow, h: H * grow, z: dist * base * 0.42,
            rx: (i ? 0 : mix(0.3, 0, arrive)) + pointer.ny * 0.1 + Math.sin(t * 0.5 + i) * 0.03, ry: (i ? mix(-0.2, ry, go) : mix(mix(-1.05, 0.05, arrive), ry, open)) + pointer.nx * 0.28 + sway * 0.07,
            blur: Math.min(0.05, i ? (1 - go) * 0.05 + Math.abs(z) * 0.006 * Number(z < -0.5) : (1 - arrive) * 0.055),
            fog: i ? Math.max(1 - go, z < 0 ? -z * 0.45 : 0) : (1 - arrive) * 0.85, rim: 1.1,
          };
        });
        const light: [number, number] = [mix(-1.1, 0.5, p) + pointer.nx, 0.55 - pointer.ny * 0.6];
        scene.clear();
        const far = poses.map((q, i) => ({ q, m: models[i]!, i })).sort((a, b) => a.q.z! - b.q.z!);
        for (const { q, m, i } of far) if (!i || p > 0.4) {
          scene.shoe(m, q, light, FOG);
        }
        scene.dust(t, p * 0.55);
      }
      if (visible && (alive || Math.abs(target - p) > 0.0005)) frame = requestAnimationFrame(draw);
    };
    const wake = () => { if (!frame && visible) { last = performance.now(); frame = requestAnimationFrame(draw); } };

    async function start(host: HTMLElement, canvas: HTMLCanvasElement) {
      const images = [...host.querySelectorAll("img")];
      images.forEach((i) => { i.loading = "eager"; });
      await Promise.all(images.map((i) => i.decode()));
      if (abort.signal.aborted) return;
      const s = createScene(canvas, 110);
      if (!s) return;
      scene = s; stop = s.destroy;
      models = await Promise.all(images.map((i) => s.load(i, i.dataset.depth!)));
      if (abort.signal.aborted) return;
      loaded = true; resize(); host.dataset.ready = "true";
    }
    // Si prepara solo quando la sezione si avvicina.
    const near = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { near.disconnect(); start(host, canvas).catch(() => {}); } }, { rootMargin: "120% 0px" });
    near.observe(host);
    const io = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; wake(); });
    io.observe(host);
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    addEventListener("scroll", wake, { passive: true, signal: abort.signal });
    if (!calm && matchMedia("(hover: hover) and (pointer: fine)").matches)
      host.addEventListener("pointermove", (e) => { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; wake(); }, { signal: abort.signal });
    document.addEventListener("close", wake, { capture: true, signal: abort.signal });
    canvas.addEventListener("webglcontextlost", () => { delete host.dataset.ready; }, { signal: abort.signal });
    return () => { abort.abort(); near.disconnect(); io.disconnect(); ro.disconnect(); cancelAnimationFrame(frame); stop(); };
  }, []);

  const title = "Guardale da vicino.";
  let n = 0;
  return (
    <section ref={root} className="depth" aria-labelledby="depth-title" data-testid="depth-scene">
      <div className="depth-pin">
        <span aria-hidden className="depth-beam" />
        <div aria-hidden className="depth-photos">
          {shoes.map((s) => <div key={s.slug}><Image src={cutout(s.slug)} alt="" fill quality={82} sizes="(min-width:1024px) 34vw, 62vw" data-depth={cutout(s.slug).replace("/cutouts/", "/depth/")} className="object-contain" /></div>)}
        </div>
        <canvas ref={canvasRef} aria-hidden />
        <div className="depth-copy gutter">
          <h2 id="depth-title" className="title text-[clamp(2.3rem,5.4vw,5rem)]" aria-label={title}>
            {title.split(" ").map((word) => <span key={word} aria-hidden className="inline-block whitespace-pre">{[...word].map((c) => <span key={n} className="depth-letter" style={{ "--n": (n++ * 7) % 12 } as React.CSSProperties}>{c}</span>)} </span>)}
          </h2>
          <ul className="depth-links">
            {shoes.map((s) => <li key={s.slug} className="flex items-center justify-between gap-4"><Link href={`/prodotti/${s.slug}`} className="link inline-flex min-h-11 items-center ">{s.name}</Link><span className="tabular-nums">{money(s.priceCents)}</span></li>)}
          </ul>
        </div>
      </div>
    </section>
  );
}
