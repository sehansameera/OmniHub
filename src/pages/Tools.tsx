import { useState, useEffect, useRef } from "react";
import QRCode from "qrcode";
import { AudioLines, Timer, KeyRound, QrCode, Copy } from "lucide-react";
export const utilities = [
  "Ambient Mixer",
  "Pomodoro",
  "Password Generator",
  "QR & Prompts",
];
export const symbols = [AudioLines, Timer, KeyRound, QrCode];
function Mixer() {
  const ctx = useRef<AudioContext | null>(null),
    gains = useRef<GainNode[]>([]);
  const [v, set] = useState([0, 0, 0, 0]);
  useEffect(
    () => () => {
      ctx.current?.close();
    },
    [],
  );
  function change(i: number, value: number) {
    const c = (ctx.current ??= new AudioContext());
    void c.resume();
    if (!gains.current[i]) {
      const g = (gains.current[i] = c.createGain());
      g.gain.value = 0;
      g.connect(c.destination);
      if (i === 2) {
        for (const hz of [74, 74.5, 111]) {
          const o = c.createOscillator();
          o.frequency.value = hz;
          o.connect(g);
          o.start();
        }
      } else {
        const b = c.createBuffer(1, c.sampleRate * 5, c.sampleRate),
          a = b.getChannelData(0);
        let burst = 0;
        for (let j = 0; j < a.length; j++) {
          if (Math.random() < 0.0009) burst = 1;
          a[j] =
            (Math.random() * 2 - 1) *
            (i === 3
              ? 0.04 + (burst *= 0.989)
              : i === 0
                ? 0.65 + 0.25 * Math.sin(j / 3800) + burst * 0.1
                : 1);
        }
        const s = c.createBufferSource(),
          f = c.createBiquadFilter();
        s.buffer = b;
        s.loop = true;
        f.frequency.value = [1450, 20000, 0, 3800][i];
        s.connect(f).connect(g);
        s.start();
      }
    }
    gains.current[i].gain.setTargetAtTime(
      value / (i === 2 ? 1400 : 550),
      c.currentTime,
      0.04,
    );
    set((old) => old.map((x, j) => (i === j ? value : x)));
  }
  return (
    <>
      {["Rain", "White Noise", "Deep Space Hum", "Fire Crackle"].map((x, i) => (
        <label key={x}>
          {x} · {v[i]}%
          <input
            type="range"
            value={v[i]}
            onChange={(e) => change(i, +e.target.value)}
          />
        </label>
      ))}
      <button onClick={() => v.forEach((_, i) => change(i, 0))}>
        Mute all
      </button>
    </>
  );
}
function Focus() {
  const [length, size] = useState(1500),
    [left, set] = useState(length),
    [until, run] = useState(0);
  useEffect(() => {
    if (!until) return;
    const t = setInterval(() => {
      const n = Math.ceil((until - Date.now()) / 1000);
      set(Math.max(0, n));
      if (n <= 0) run(0);
    }, 200);
    return () => clearInterval(t);
  }, [until]);
  return (
    <>
      <h1>
        {left
          ? Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0")
          : "Time’s up!"}
      </h1>
      <div className="row">
        <button
          className="primary"
          onClick={() => {
            if (!left) set(length);
            run(until ? 0 : Date.now() + (left || length) * 1000);
          }}
        >
          {until ? "Pause" : "Start"}
        </button>
        {[25, 5].map((n) => (
          <button
            key={n}
            onClick={() => {
              run(0);
              size(n * 60);
              set(n * 60);
            }}
          >
            {n} min reset
          </button>
        ))}
      </div>
    </>
  );
}
function generate(n: number) {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(n)),
    (x) =>
      "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@"[
        x % 64
      ],
  ).join("");
}
function Clipboard({ value }: { value: string }) {
  const [msg, set] = useState("Copy");
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          set("Copied");
        } catch {
          set("Select and copy manually");
        }
        setTimeout(() => set("Copy"), 1800);
      }}
    >
      <Copy />
      {msg}
    </button>
  );
}
function Password() {
  const [n, size] = useState(20),
    [s, set] = useState(() => generate(20));
  return (
    <>
      <label>
        Length · {n}
        <input
          type="range"
          min="12"
          max="64"
          value={n}
          onChange={(e) => {
            size(+e.target.value);
            set(generate(+e.target.value));
          }}
        />
      </label>
      <code className="break-all">{s}</code>
      <div className="row">
        <button onClick={() => set(generate(n))}>Generate</button>
        <Clipboard value={s} />
      </div>
    </>
  );
}
function QR() {
  const [s, set] = useState(location.href),
    [img, image] = useState("");
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(s)
      .then((x) => active && image(x))
      .catch(() => active && image(""));
    return () => {
      active = false;
    };
  }, [s]);
  return (
    <>
      <label>
        URL or text
        <input
          maxLength={500}
          value={s}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {img && (
        <a download="omnihub.png" href={img}>
          <img src={img} alt="Download QR code" />
          Download QR
        </a>
      )}
      {[
        "Design a 10-minute warm-up for a creative writing session.",
        "Explain quantum tunneling using a story and a diagram.",
        "Outline a puzzle game set in a silent space station.",
      ].map((x) => (
        <div key={x} className="panel stack">
          {x}
          <Clipboard value={x} />
        </div>
      ))}
    </>
  );
}
export function Tool({ index }: { index: number }) {
  const View = [Mixer, Focus, Password, QR][index];
  return <View />;
}
