import { management } from "../services/adminService";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent,
} from "react";
import { motion, useReducedMotion, animate } from "framer-motion";
import { Orbit, Flag, ArrowUpRight } from "lucide-react";
import type { Item } from "../data/seed";

const desktop = matchMedia(
  "(min-width: 901px) and (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)",
);
const device = navigator as Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};
export const effects = () =>
  desktop.matches &&
  !device.maxTouchPoints &&
  (device.hardwareConcurrency || 8) > 4 &&
  (device.deviceMemory ?? 8) > 4 &&
  !device.connection?.saveData;

function firstVisit() {
  try {
    const key = "omnihub.intro";
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
    return !matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}
export function Atmosphere() {
  const [intro, show] = useState(firstVisit);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!intro) return;
    const timer = setTimeout(() => show(false), 1100);
    return () => clearTimeout(timer);
  }, [intro]);
  useEffect(() => {
    const el = canvas.current!;
    let frame = 0,
      last = 0;
    const motes = Array.from({ length: 52 }, () => ({
      x: Math.random(),
      y: Math.random(),
      size: 0.6 + Math.random() * 1.45,
    }));
    function restart() {
      cancelAnimationFrame(frame);
      el.hidden = !effects() || document.hidden;
      if (el.hidden) return;
      const ctx = el.getContext("2d");
      if (!ctx) return;
      const w = (el.width = Math.min(innerWidth, 1600)),
        h = (el.height = Math.round((innerHeight * w) / innerWidth));
      function paint(now: number) {
        frame = requestAnimationFrame(paint);
        if (now - last < 33) return;
        last = now;
        ctx!.clearRect(0, 0, w, h);
        for (const p of motes) {
          ctx!.fillStyle = p.size > 1.6 ? "#7ddfff66" : "#cebdff66";
          ctx!.beginPath();
          ctx!.arc(
            p.x * w + 16 * Math.sin(now / 8000 + p.y * 8),
            h - ((p.y * h + now * 0.005 * p.size) % h),
            p.size,
            0,
            Math.PI * 2,
          );
          ctx!.fill();
        }
      }
      frame = requestAnimationFrame(paint);
    }
    restart();
    desktop.addEventListener("change", restart);
    window.addEventListener("resize", restart);
    document.addEventListener("visibilitychange", restart);
    return () => {
      cancelAnimationFrame(frame);
      desktop.removeEventListener("change", restart);
      window.removeEventListener("resize", restart);
      document.removeEventListener("visibilitychange", restart);
    };
  }, []);
  return (
    <>
      <canvas ref={canvas} className="dust" aria-hidden="true" />
      {intro && (
        <div className="shutter" aria-hidden="true">
          <div className="logo">
            <Orbit />
            Omni<span>Hub</span>
          </div>
        </div>
      )}
    </>
  );
}

// Shared across routes and filters. Disconnect each target after its first reveal.
let observer: IntersectionObserver | undefined;
export function reveal(node: HTMLElement | null) {
  if (
    !node ||
    !window.IntersectionObserver ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          entry.target.classList.remove("awaiting");
          observer?.unobserve(entry.target);
        }
    },
    { rootMargin: "0px 0px 24px" },
  );
  node.classList.add("awaiting");
  observer.observe(node);
  return () => observer?.unobserve(node);
}
export function MediaCard({
  children,
  index,
  media,
}: {
  children: ReactNode;
  index: number;
  media: boolean;
}) {
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  function tilt(e: PointerEvent<HTMLElement>) {
    if (e.pointerType !== "mouse" || !desktop.matches || device.maxTouchPoints)
      return;
    const { currentTarget: node, clientX, clientY } = e;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const rect = node.getBoundingClientRect();
      const x = (clientX - rect.left) / rect.width - 0.5,
        y = (clientY - rect.top) / rect.height - 0.5;
      node.style.setProperty("--spot-x", (x + 0.5) * 100 + "%");
      node.style.setProperty("--spot-y", (y + 0.5) * 100 + "%");
      if (!media || !effects()) return;
      node.style.setProperty("--rx", -y * 11 + "deg");
      node.style.setProperty("--ry", x * 13 + "deg");
      node.style.setProperty("--gx", x * 95 + "%");
      node.style.setProperty("--gy", y * 95 + "%");
      node.dataset.tilt = "on";
    });
  }
  function reset(e: PointerEvent<HTMLElement>) {
    cancelAnimationFrame(frame.current);
    delete e.currentTarget.dataset.tilt;
  }
  return (
    <article
      ref={reveal}
      style={{ transitionDelay: (index % 4) * 45 + "ms" }}
      className={media ? "media" : ""}
      onPointerMove={tilt}
      onPointerLeave={reset}
      onPointerCancel={reset}
    >
      {children}
    </article>
  );
}

export function Pill({ group, active }: { group: string; active: boolean }) {
  const reduce = useReducedMotion();
  return active ? (
    <motion.i
      aria-hidden="true"
      className="pill"
      layoutId={reduce ? undefined : group}
      transition={{ type: "spring", stiffness: 460, damping: 38 }}
    />
  ) : null;
}

export function Count({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const node = ref.current!;
    if (reduce) {
      node.textContent = String(value);
      return;
    }
    const control = animate(Number(node.textContent), value, {
      duration: 0.5,
      ease: "easeOut",
      onUpdate: (n) => (node.textContent = String(Math.round(n))),
    });
    return () => control.stop();
  }, [value, reduce]);
  return (
    <h2 ref={ref} aria-label={String(value)}>
      0
    </h2>
  );
}

export function BrokenLink({
  item,
  signedIn,
  signIn,
}: {
  item: Item;
  signedIn: boolean;
  signIn: () => void;
}) {
  const [state, notify] = useState("");
  async function report() {
    if (!signedIn) return signIn();
    notify("Sending…");
    try {
      await management.report(item);
      notify("Reported to administrators");
    } catch {
      notify("Report failed. Try again or review a GitHub draft.");
    }
  }

  const [review, set] = useState(false);
  const params = new URLSearchParams({
    title: "Broken player: " + item.title,
    body: "The player did not load for " + item.title + " (" + item.id + ").",
  });
  return (
    <div className="report">
      <button aria-expanded={review} onClick={() => set(!review)}>
        <Flag />
        Report broken link
      </button>
      {review && (
        <div className="row">
          <button
            disabled={
              state === "Sending…" || state === "Reported to administrators"
            }
            onClick={report}
          >
            {signedIn ? "Send private report" : "Sign in to report"}
          </button>
          {state && <p role="status">{state}</p>}
          <p>Alternatively, review a GitHub issue before posting publicly.</p>
          <a
            className="btn"
            target="_blank"
            rel="noreferrer"
            href={
              "https://github.com/sehansameera/OmniHub/issues/new?" + params
            }
          >
            Review draft <ArrowUpRight />
          </a>
        </div>
      )}
    </div>
  );
}
