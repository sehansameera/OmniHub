import { useEffect, useRef, useState } from "react";
type Props = { score: (n: number) => void };
export function Reaction({ score }: Props) {
  const [label, set] = useState("Click to start"),
    timer = useRef(0),
    start = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      className={"reaction " + (label === "GO!" ? "go" : "")}
      onPointerDown={(e) => {
        if (e.button === 0) hit();
      }}
      onKeyDown={(e) => {
        if (!e.repeat && ["Enter", " "].includes(e.key)) hit();
      }}
    >
      {label}
    </button>
  );
  function hit() {
    if (label === "Wait for green…") {
      clearTimeout(timer.current);
      set("Too early! Retry");
    } else if (label === "GO!") {
      const ms = Math.round(performance.now() - start.current);
      score(ms);
      set(ms + " ms • Retry");
    } else {
      set("Wait for green…");
      timer.current = window.setTimeout(
        () => {
          start.current = performance.now();
          set("GO!");
        },
        1500 + Math.random() * 3200,
      );
    }
  }
}
const winner = (b: string[]) =>
  ["012", "345", "678", "036", "147", "258", "048", "246"]
    .map((line) => [...line].map((i) => b[+i]).join(""))
    .find((x) => x === "XXX" || x === "OOO")?.[0];
export function Tic({ score }: Props) {
  const empty = () => Array(9).fill("") as string[];
  const [b, set] = useState(empty);
  const end = winner(b) || !b.includes("");
  function play(i: number) {
    if (end || b[i]) return;
    const a = [...b];
    a[i] = "X";
    if (!winner(a) && a.includes("")) {
      const options = [4, 0, 8, 2, 6, 1, 3, 5, 7].filter((j) => !a[j]);
      const win = (s: string) =>
        options.find((j) => winner(a.map((x, k) => (k === j ? s : x))));
      a[win("O") ?? win("X") ?? options[0]] = "O";
    }
    if (winner(a) || !a.includes(""))
      score(winner(a) === "X" ? 3 : winner(a) ? 0 : 1);
    set(a);
  }
  return (
    <>
      <p>
        {winner(b) === "X"
          ? "You win!"
          : winner(b)
            ? "AI wins"
            : end
              ? "Draw"
              : "You are X • Win 3 pts, draw 1 pt"}
      </p>
      <div className="grid grid-cols-3 gap-2 mx-auto max-w-xs">
        {b.map((x, i) => (
          <button
            key={i}
            aria-label={"Cell " + (i + 1)}
            className="aspect-square text-4xl"
            onClick={() => play(i)}
          >
            {x}
          </button>
        ))}
      </div>
      <button onClick={() => set(empty())}>Restart</button>
    </>
  );
}
export function Snake({ score }: Props) {
  const [body, set] = useState([135, 134, 133]),
    [food, feed] = useState(139),
    [state, status] = useState("Ready");
  const dir = useRef(1),
    next = useRef(1);
  const arrows = ["←", "↑", "↓", "→"],
    steps = [-1, -16, 16, 1];
  function turn(i: number) {
    if (i >= 0 && steps[i] !== -dir.current) next.current = steps[i];
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      const i = ["ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight"].indexOf(
        e.key,
      );
      if (i >= 0) {
        e.preventDefault();
        turn(i);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (state !== "Playing") return;
    const timer = setTimeout(() => {
      const d = (dir.current = next.current),
        h = body[0] + d,
        eat = h === food,
        a = eat ? body : body.slice(0, -1);
      if (
        h < 0 ||
        h >= 256 ||
        Math.abs((h % 16) - (body[0] % 16)) > 1 ||
        a.includes(h)
      ) {
        score(body.length - 3);
        status("Game over");
        return;
      }
      const snake = [h, ...a];
      set(snake);
      if (eat) {
        if (snake.length === 256) {
          status("Victory");
          score(253);
          return;
        }
        let f;
        do {
          f = Math.floor(Math.random() * 256);
        } while (snake.includes(f));
        feed(f);
      }
    }, 165);
    return () => clearTimeout(timer);
  }, [body, state, food]);
  return (
    <>
      <p>
        {state} • {body.length - 3} points
      </p>
      <div className="snake">
        {Array.from({ length: 256 }, (_, i) => (
          <i
            key={i}
            style={{
              background: body.includes(i)
                ? "#ff3344"
                : food === i
                  ? "#6fff95"
                  : "#202026",
            }}
          />
        ))}
      </div>
      <div className="row justify-center">
        {arrows.map((x, i) => (
          <button key={x} onClick={() => turn(i)}>
            {x}
          </button>
        ))}
        <button
          onClick={() => {
            if (state === "Playing") return status("Paused");
            if (state !== "Paused") {
              set([135, 134, 133]);
              feed(139);
              dir.current = next.current = 1;
            }
            status("Playing");
          }}
        >
          {state === "Playing"
            ? "Pause"
            : state === "Paused"
              ? "Resume"
              : "Start"}
        </button>
      </div>
    </>
  );
}
