"use client";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { createScene, pacer, strain } from "@/lib/scene3d";

/**
 * Dà volume alla foto della scarpa. La foto resta nella pagina (serve a LCP, SEO e lettori di schermo);
 * quando WebGL è pronto la scena 3D prende il suo posto. Fuori dallo schermo non si disegna nulla.
 */
const MAX_Y = 0.62;
const MAX_X = 0.2;
const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));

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
      await img.decode();
      if (signal.aborted) return;
      const scene = createScene(canvas, 190);
      if (!scene) return;
      stop = scene.destroy;
      const shoe = await scene.load(img, src.replace("/cutouts/", "/depth/"));
      if (signal.aborted) return;

      const hex = getComputedStyle(host).getPropertyValue("--accent").trim(); // i pezzetti colorati riprendono l'accento della pagina
      const accent = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255 || 0) as [number, number, number];
      const now = { x: 0, y: calm ? 0 : -0.8, light: [-0.45, 0.6] as [number, number] }; // entra girando
      const goal = { x: 0, y: 0, light: [-0.45, 0.6] as [number, number] };
      const box = { x: 0, y: 0, w: 1, h: 1 };
      let drag: { id: number; x: number; y: number; from: number } | null = null;
      let frame = 0, last = 0, visible = true, born = performance.now();

      const resize = () => {
        // Stesso riquadro che object-fit: contain dà alla foto.
        const s = getComputedStyle(img), px = (v: string) => parseFloat(v) || 0;
        const l = px(s.paddingLeft), t = px(s.paddingTop), w = img.clientWidth - l - px(s.paddingRight), h = img.clientHeight - t - px(s.paddingBottom);
        const k = Math.min(w / img.naturalWidth, h / img.naturalHeight);
        box.w = img.naturalWidth * k; box.h = img.naturalHeight * k;
        box.x = l + w / 2 - canvas.offsetLeft; box.y = t + (align === "bottom" ? h - box.h / 2 : h / 2) - canvas.offsetTop;
        scene.resize(strain.level ? 1 : Math.min(devicePixelRatio, 2), [box.x, box.y, box.w * 2.4]);
        wake();
      };
      const pace = pacer(resize);
      const draw = (time: number) => {
        frame = 0;
        const dt = Math.max(0, Math.min((time - last) / 1000, strain.level > 1 ? 0.25 : 0.05)); // il primo fotogramma può avere un orario già passato
        const alive = !calm && strain.level < 2 && !document.querySelector("dialog[open]"); // in pausa sotto il carrello aperto
        if (alive) pace((time - last) / 1000);
        last = time;
        const ease = calm ? 1 : 1 - Math.exp(-dt * (drag ? 22 : 6.5));
        now.x += (goal.x - now.x) * ease; now.y += (goal.y - now.y) * ease;
        for (const i of [0, 1] as const) now.light[i] += (goal.light[i] - now.light[i]) * ease;
        const age = Math.max(0, time - born) / 1000;
        const float = !calm && strain.level < 2 ? Math.min(age / 1.5, 1) : 0; // galleggia: non sta mai del tutto ferma
        const up = (0.5 + 0.5 * Math.sin(age * 1.15 - 1.57)) * float;
        const pose = { ...box, y: box.y - up * box.w * 0.026, rx: now.x + Math.sin(age * 0.8) * 0.035 * float, ry: now.y + Math.sin(age * 0.62) * 0.13 * float };
        const burst = calm ? 1 : 1 - Math.pow(1 - Math.min(age / 1.4, 1), 4);

        scene.clear();
        scene.chips(shoe, pose, calm ? 0 : age, burst, accent, false);
        scene.shadow(shoe, { ...pose, x: box.x + box.w * (0.07 + pose.ry * 0.12), y: box.y + box.w * (0.055 + up * 0.02), z: -box.w * 0.28, rx: 0, ry: pose.ry * 0.6 }, 0.34);
        scene.shoe(shoe, pose, now.light);
        scene.chips(shoe, pose, calm ? 0 : age, burst, accent, true);

        host.style.setProperty("--up", up.toFixed(3));
        host.dataset.angle = String(Math.round(now.y * 57.3));
        if (visible && (alive || age < 1.5 || Math.abs(goal.x - now.x) + Math.abs(goal.y - now.y) > 0.002)) frame = requestAnimationFrame(draw);
      };
      const wake = () => { if (!frame && visible) { last = performance.now(); frame = requestAnimationFrame(draw); } };
      const rest = () => { // da ferma segue lo scorrimento della pagina
        const r = host.getBoundingClientRect();
        goal.x = 0; goal.y = calm ? 0 : clamp(-scrollY / (r.height || 1) * 0.7, 0.45);
        goal.light = [-0.45, 0.6];
        wake();
      };

      const on = <K extends keyof WindowEventMap>(t: K, f: (e: WindowEventMap[K]) => void) => window.addEventListener(t, f, { passive: true, signal });
      if (mouse && !calm) on("pointermove", (e) => {
        if (drag || !visible) return;
        const r = host.getBoundingClientRect();
        const x = clamp((e.clientX - r.left - r.width / 2) / innerWidth, 1), y = clamp((e.clientY - r.top - r.height / 2) / innerHeight, 1);
        goal.y = x * 0.75; goal.x = y * MAX_X; goal.light = [x * 1.8 - 0.1, 0.45 - y * 1.2]; // la luce segue il mouse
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
        goal.light = [goal.y * 1.6 - 0.2, 0.6];
        wake();
      }, { signal });
      const end = (e: PointerEvent) => { if (drag?.id === e.pointerId) { drag = null; rest(); } };
      host.addEventListener("pointerup", end, { signal });
      host.addEventListener("pointercancel", end, { signal });
      document.addEventListener("close", () => wake(), { capture: true, signal });
      canvas.addEventListener("webglcontextlost", () => { delete host.dataset.ready; }, { signal }); // torna la foto

      const ro = new ResizeObserver(resize);
      ro.observe(host);
      const io = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; wake(); });
      io.observe(host);
      resize();
      cancelAnimationFrame(frame); born = last = performance.now(); draw(born);
      host.dataset.ready = "true";
      stop = () => { ro.disconnect(); io.disconnect(); cancelAnimationFrame(frame); scene.destroy(); };
    }

    start(host, canvas, img).catch(() => {}); // qualunque problema: resta la foto
    return () => { abort.abort(); stop(); };
  }, [src, align]);

  return (
    <div ref={stage} className={`shoe3d absolute inset-0 ${className}`} data-testid="shoe-3d">
      <span aria-hidden className="shoe3d-glow" />
      <span aria-hidden className="shoe3d-shadow" />
      <Image src={src} alt={alt} fill priority quality={82} sizes={sizes} draggable={false} className={imageClassName} />
      <canvas ref={canvasRef} aria-hidden />
    </div>
  );
}
