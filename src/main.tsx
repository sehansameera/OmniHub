import { useState, useEffect, useRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { motion, MotionConfig } from "framer-motion";
import {
  House,
  Gamepad2,
  Clapperboard,
  Newspaper,
  LayoutGrid,
  Search,
  Menu,
  X,
  Shield,
  UserRound,
  Megaphone,
  ArrowRight,
  Flame,
  Play,
  ChevronLeft,
  ChevronRight,
  BadgeCheck,
  Heart,
  Bookmark,
  Trophy,
  Dices,
  Sparkles,
  Orbit,
  Lightbulb,
} from "lucide-react";
import { Admin, Editor, empty, moods } from "./pages/Admin";
import { Tool, utilities, symbols } from "./pages/Tools";
import { Snake, Tic, Reaction } from "./components/Games";
import { dataService, initial } from "./services/dataService";
import { Account, message } from "./components/Account";
import { supabase } from "./lib/supabase";
import type { User } from "@supabase/supabase-js";
import type { Item } from "./data/seed";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./style.css";
const nav = ["Home", "Arcade", "Cinema", "Blogs", "Tools"],
  icons = [House, Gamepad2, Clapperboard, Newspaper, LayoutGrid];
const route = () =>
  [...nav, "Admin"].find((n) => "#/" + n.toLowerCase() === location.hash) ||
  "Home";
const tools: Item[] = utilities.map((title, art) => ({
  title,
  kind: "Tools",
  category: "Utility",
  id: "t" + art,
  art,
}));
const facts = [
  "A day on Venus lasts longer than its year when measured by one rotation relative to the stars.",
  "Octopuses have three hearts and blue blood.",
  "Sunlight takes about eight minutes to reach Earth.",
  "A group of flamingos is called a flamboyance.",
  "Sharks existed before trees.",
  "The Moon moves about 3.8 centimeters farther from Earth each year.",
  "Butterflies taste with their feet.",
];
const read = (i: Item) =>
  Math.ceil((i.body?.split(/\s+/).length || 1) / 200) + " min read";
function Art({ i }: { i: Item }) {
  return (
    <div
      className={"art a" + i.art}
      style={
        i.art < 6
          ? {
              backgroundPosition:
                (i.art % 3) * 50 + "% " + (i.art < 3 ? "58.5%" : "95%"),
            }
          : undefined
      }
    >
      {i.cover && (
        <img
          referrerPolicy="no-referrer"
          alt=""
          src={i.cover}
          onError={(e) => (e.currentTarget.hidden = true)}
        />
      )}
    </div>
  );
}
function Hero({ open, visible }: { open: (i: Item) => void; visible: Item[] }) {
  const [n, set] = useState(0);
  const opts = ["Arcade", "Cinema", "Blogs", "Tools"].filter((k) =>
    visible.some((i) => i.kind === k),
  );
  const slides = [
    null,
    ...visible
      .filter((i) => ["Arcade", "Cinema"].includes(i.kind))
      .filter((i, j, a) => j === a.findIndex((x) => x.kind === i.kind)),
  ];
  const i = slides[n];
  return (
    <section className="hero">
      {i && <Art i={i} />}
      <div className="stars">
        {Array.from({ length: 28 }, (_, j) => (
          <i
            key={j}
            style={{
              left: ((j * 37) % 100) + "%",
              top: ((j * 23) % 100) + "%",
              animationDelay: -j * 0.34 + "s",
            }}
          />
        ))}
      </div>
      <div className="intro" key={n}>
        <small>{i ? "Featured " + i.kind : "Welcome to"}</small>
        <h1>
          {i ? (
            i.title
          ) : (
            <>
              Omni<span>Hub</span>
            </>
          )}
        </h1>
        <p>
          {i
            ? i.category + " • " + (i.mood || "Browser game")
            : "Your all-in-one entertainment & utility hub."}
        </p>
        <div className="row">
          {i ? (
            <button className="primary" onClick={() => open(i)}>
              <Play />
              Open {i.title}
            </button>
          ) : (
            opts.slice(0, 2).map((k, j) => {
              const Icon = icons[nav.indexOf(k)];
              return (
                <a
                  key={k}
                  onPointerMove={(e) => {
                    if (
                      e.pointerType !== "mouse" ||
                      matchMedia("(prefers-reduced-motion: reduce)").matches
                    )
                      return;
                    const r = e.currentTarget.getBoundingClientRect();
                    e.currentTarget.style.translate =
                      (e.clientX - r.x - r.width / 2) * 0.075 +
                      "px " +
                      (e.clientY - r.y - r.height / 2) * 0.14 +
                      "px";
                  }}
                  onPointerLeave={(e) => (e.currentTarget.style.translate = "")}
                  className={"btn " + (!j ? "primary" : "")}
                  href={"#/" + k.toLowerCase()}
                >
                  <Icon />
                  {k === "Arcade"
                    ? "Play Games"
                    : k === "Cinema"
                      ? "Watch Movies"
                      : k}
                </a>
              );
            })
          )}
        </div>
      </div>
      {slides.length > 1 && (
        <>
          <div className="dots">
            {slides.map((_, j) => (
              <button
                key={j}
                aria-label={"Slide " + (j + 1)}
                className={n === j ? "current" : ""}
                onClick={() => set(j)}
              />
            ))}
          </div>
          <div className="arrows">
            {[ChevronLeft, ChevronRight].map((Icon, j) => (
              <button
                aria-label={j ? "Next" : "Previous"}
                key={j}
                onClick={() =>
                  set((n + (j ? 1 : -1) + slides.length) % slides.length)
                }
              >
                <Icon />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
function Modal({
  children,
  close,
  wide,
  dim,
}: {
  children: ReactNode;
  close: () => void;
  wide: boolean;
  dim: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={(wide ? "wide " : "") + (dim ? "dim" : "")}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="stack">
        <button className="close" aria-label="Close" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
function Root() {
  const [user, set] = useState<User | null | undefined>();
  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_, session) =>
      set(session?.user ?? null),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  if (!supabase)
    return (
      <main className="maintenance">
        <Orbit />
        <h2>Connect OmniHub to Supabase</h2>
        <p>
          Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and rebuild.
        </p>
      </main>
    );
  if (user === undefined)
    return (
      <main className="maintenance">
        <Orbit />
        Checking session…
      </main>
    );
  return <App key={user?.id || "visitor"} user={user} />;
}
function App({ user }: { user: User | null }) {
  const [ready, setReady] = useState(false),
    [error, report] = useState(""),
    version = useRef(0),
    busy = useRef(false);
  const [db, update] = useState(initial),
    [page, go] = useState(route),
    [menu, toggle] = useState(false),
    [hide, dismiss] = useState(""),
    [mode, show] = useState(""),
    [id, pick] = useState(""),
    [draft, edit] = useState<Item>(),
    [q, query] = useState(""),
    [filter, choose] = useState("All"),
    [mood, setMood] = useState("All"),
    [term, search] = useState(""),
    [dim, lights] = useState(false),
    [cursor, move] = useState(0);

  async function refresh() {
    const token = ++version.current;
    try {
      const d = await dataService.load(!!user);
      if (token === version.current) {
        update(d);
        setReady(true);
      }
    } catch (e) {
      if (token === version.current) report(message(e));
    }
  }
  useEffect(() => {
    void refresh();
    const focus = () => {
      if (!document.hidden) void refresh();
    };
    window.addEventListener("focus", focus);
    return () => {
      version.current++;
      window.removeEventListener("focus", focus);
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      try {
        const next = await dataService.settings();
        if (
          next.banner !== db.banner ||
          next.maintenance !== db.maintenance ||
          next.disabled.join() !== db.disabled.join() ||
          (page === "Admin" && db.admin)
        )
          await refresh();
      } catch (e) {
        report(message(e));
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [db, ready, page]);
  async function run(action: () => Promise<unknown>) {
    if (busy.current) {
      report("Please wait for the previous change to finish.");
      return false;
    }
    busy.current = true;
    report("");
    try {
      await action();
      await refresh();
      return true;
    } catch (e) {
      report(message(e));
      return false;
    } finally {
      busy.current = false;
    }
  }
  const notice = error && (
    <button className="primary" role="alert" onClick={() => report("")}>
      {error} ×
    </button>
  );
  function close() {
    show("");
    lights(false);
    toggle(false);
  }
  function palette() {
    search("");
    move(0);
    show("search");
    toggle(false);
  }
  useEffect(() => {
    function change() {
      close();
      go(route());
      choose("All");
      query("");
      setMood("All");
      window.scrollTo(0, 0);
    }
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        palette();
      }
    }
    window.addEventListener("hashchange", change);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("hashchange", change);
      window.removeEventListener("keydown", key);
    };
  }, []);
  const enabled = (k: string) => !db.disabled.includes(k);
  const visible = [...db.items, ...tools].filter(
    (i) =>
      enabled(i.kind) &&
      (!i.status ||
        i.status === "Official" ||
        (i.status === "Community" && enabled("Community"))),
  );
  const active = visible.find((i) => i.id === id);
  function open(i: Item) {
    pick(i.id);
    show("item");
    lights(false);

    void dataService
      .record(i, user?.id)
      .then(() => {
        if (user && i.kind === "Cinema")
          update((old) => ({
            ...old,
            history: [i.id, ...old.history.filter((x) => x !== i.id)],
          }));
      })
      .catch((e) => report(message(e)));
  }
  function editor(i: Item) {
    edit(i);
    show("edit");
  }
  const matches = visible.filter((i) =>
    (i.title + " " + i.kind + " " + i.category + " " + (i.mood || ""))
      .toLowerCase()
      .includes(term.trim().toLowerCase()),
  );
  const home = page === "Home",
    cinema = page === "Cinema",
    blogs = page === "Blogs";
  function grid(items: Item[]) {
    return items.length ? (
      <div className={cinema ? "cards posters" : "cards"}>
        {items.map((i, j) => {
          const Icon = symbols[i.art],
            blog = i.kind === "Blogs";
          return (
            <motion.article
              key={i.id}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.38, delay: (j % 3) * 0.07 }}
            >
              <button className="card" onClick={() => open(i)}>
                {i.kind === "Tools" ? (
                  <>
                    <Icon />
                    {i.title}
                    <ArrowRight />
                  </>
                ) : (
                  <>
                    <Art i={i} />
                    <div className="caption">
                      <div>
                        <h3>
                          {i.title}
                          {i.status === "Official" && <BadgeCheck />}
                        </h3>
                        <p>
                          {i.category}
                          {blog
                            ? " · " + read(i) + " · ♥ " + (i.likes || 0)
                            : i.mood
                              ? " · " + i.mood
                              : ""}
                        </p>
                      </div>
                      {!blog && (
                        <b>
                          <Play fill="currentColor" />
                        </b>
                      )}
                    </div>
                  </>
                )}
              </button>
            </motion.article>
          );
        })}
      </div>
    ) : (
      <p>No matches yet.</p>
    );
  }
  function section(k: string, j: number) {
    if (!enabled(k)) return null;
    const Icon = [Flame, Clapperboard, Newspaper, LayoutGrid][j];
    const list = visible.filter(
      (i) => i.kind === k && (k !== "Blogs" || i.status === "Official"),
    );
    return (
      <section key={k}>
        <div className="heading">
          <h2>
            <Icon />
            {
              [
                "Trending Games",
                "Latest Movies",
                "Official Blogs",
                "Quick Tools",
              ][j]
            }
          </h2>
          <a href={"#/" + k.toLowerCase()}>
            View all <ArrowRight />
          </a>
        </div>
        {grid(list.slice(0, k === "Tools" ? 4 : 3))}
      </section>
    );
  }
  const all = visible.filter((i) => i.kind === page);
  const filters = cinema
    ? ["Movie", "TV Series", "Watchlist", "Continue Watching"]
    : blogs
      ? ["Official", ...(enabled("Community") ? ["Community"] : [])]
      : page === "Arcade"
        ? [...new Set(all.map((i) => i.category))]
        : [];
  let list = all.filter(
    (i) =>
      (filter === "All" ||
        (!blogs && filter === i.category) ||
        filter === i.status ||
        (filter === "Watchlist" && db.saved.includes(i.id)) ||
        (filter === "Continue Watching" && db.history.includes(i.id))) &&
      (mood === "All" || mood === i.mood) &&
      (i.title + " " + i.category + " " + (i.body || ""))
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  if (filter === "Continue Watching")
    list.sort((a, b) => db.history.indexOf(a.id) - db.history.indexOf(b.id));
  function detail(i: Item) {
    const Game =
      i.url === "snake"
        ? Snake
        : i.url === "reaction"
          ? Reaction
          : i.url === "ttt"
            ? Tic
            : null;
    function score(n: number) {
      if (!user) return;
      void dataService
        .score(i.id, n)
        .then(() => dataService.scores())
        .then((scores) => update((old) => ({ ...old, scores })))
        .catch((e) => report(message(e)));
    }
    return (
      <>
        <h2>{i.title}</h2>
        {i.kind === "Tools" ? (
          <Tool index={i.art} />
        ) : i.kind === "Blogs" ? (
          <>
            <Art i={i} />
            <p>
              {i.status} · {i.category} · {read(i)}
            </p>
            <div className="whitespace-pre-wrap leading-7">{i.body}</div>
            <button
              onClick={() =>
                user
                  ? run(() =>
                      dataService.toggle(
                        "blog_likes",
                        i.id,
                        db.liked.includes(i.id),
                      ),
                    )
                  : show("auth")
              }
            >
              <Heart fill={db.liked.includes(i.id) ? "red" : "none"} />
              {i.likes || 0} likes
            </button>
          </>
        ) : (
          <>
            {Game ? (
              <Game score={score} />
            ) : (
              <iframe
                title={i.title}
                sandbox={
                  new URL(i.url!).origin === location.origin
                    ? "allow-scripts allow-pointer-lock"
                    : "allow-scripts allow-same-origin allow-presentation allow-pointer-lock"
                }
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                src={i.url}
              />
            )}
            {i.kind === "Cinema" ? (
              <div className="row">
                <button onClick={() => lights(!dim)}>
                  <Lightbulb />
                  Lights {dim ? "on" : "off"}
                </button>
                <button
                  onClick={() =>
                    user
                      ? run(() =>
                          dataService.toggle(
                            "watchlist",
                            i.id,
                            db.saved.includes(i.id),
                          ),
                        )
                      : show("auth")
                  }
                >
                  <Bookmark />
                  {db.saved.includes(i.id)
                    ? "Remove from watchlist"
                    : "Add to watchlist"}
                </button>
              </div>
            ) : (
              Game && (
                <>
                  <h3>
                    <Trophy />
                    Leaderboard
                  </h3>
                  <p>
                    {!user && (
                      <button onClick={() => show("auth")}>
                        Sign in to save scores
                      </button>
                    )}
                    {db.scores[i.id]
                      ?.map(
                        (x, j) =>
                          "#" +
                          (j + 1) +
                          " · " +
                          x +
                          (i.url === "reaction" ? " ms" : " pts"),
                      )
                      .join(" / ") || "Finish a round to record a score."}
                  </p>
                </>
              )
            )}
          </>
        )}
      </>
    );
  }
  if (!ready)
    return (
      <main className="maintenance">
        <Orbit />
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button
              onClick={() => {
                report("");
                void refresh();
              }}
            >
              Retry
            </button>
          </>
        ) : (
          "Loading OmniHub…"
        )}
      </main>
    );
  if (db.maintenance && page !== "Admin")
    return (
      <main className="maintenance">
        <Orbit />
        <h2>OmniHub is under maintenance</h2>
        <a href="#/admin">Admin access</a>
      </main>
    );
  return (
    <>
      <header>
        <div className="wrap top">
          <a className="logo" href="#/home">
            <Orbit />
            Omni<span>Hub</span>
          </a>
          <nav className={menu ? "expanded" : ""}>
            {nav.map((k, j) => {
              const Icon = icons[j];
              return (
                enabled(k) && (
                  <a
                    key={k}
                    onClick={() => toggle(false)}
                    href={"#/" + k.toLowerCase()}
                    className={page === k ? "selected" : ""}
                  >
                    <Icon />
                    {k}
                  </a>
                )
              );
            })}
          </nav>
          <button className="search" aria-label="Search" onClick={palette}>
            <Search />
            <span>Search...</span>
            <kbd>Ctrl K</kbd>
          </button>
          <button
            className="admin"
            aria-label="Account"
            onClick={() => show("auth")}
          >
            <UserRound color={user ? "#ff3445" : undefined} />
          </button>
          <a className="admin" href="#/admin" aria-label="Admin">
            <Shield />
          </a>
          <button
            className="menu"
            aria-label="Menu"
            onClick={() => toggle(!menu)}
          >
            <Menu />
          </button>
        </div>
      </header>
      {db.banner && hide !== db.banner && (
        <div className="banner">
          <Megaphone />
          {db.banner}
          <button aria-label="Dismiss" onClick={() => dismiss(db.banner)}>
            <X />
          </button>
        </div>
      )}
      <main className="wrap" key={page}>
        {!mode && notice}
        {page === "Admin" ? (
          db.admin ? (
            <Admin db={db} run={run} edit={editor} />
          ) : (
            <Account admin email={user?.email} />
          )
        ) : home ? (
          <>
            <Hero open={open} visible={visible} />
            {nav.slice(1).map(section)}
            <div className="panel stack">
              <h2>
                <Sparkles />
                Daily Fact
              </h2>
              {facts[Math.floor(Date.now() / 86400000) % facts.length]}
            </div>
          </>
        ) : !enabled(page) ? (
          <p>Section disabled.</p>
        ) : (
          <div className="stack">
            <h2>{page === "Tools" ? "Focus & Creator Tools" : page}</h2>
            {page !== "Tools" && (
              <input
                placeholder={"Search " + page}
                value={q}
                onChange={(e) => query(e.target.value)}
              />
            )}
            <div className="row">
              {filters.length > 0 &&
                ["All", ...filters].map((t) => (
                  <button
                    key={t}
                    className={filter === t ? "primary" : ""}
                    onClick={() =>
                      !user && ["Watchlist", "Continue Watching"].includes(t)
                        ? show("auth")
                        : choose(t)
                    }
                  >
                    {t}
                  </button>
                ))}
              {cinema && (
                <>
                  <select
                    aria-label="Mood"
                    value={mood}
                    onChange={(e) => setMood(e.target.value)}
                  >
                    <option value="All">All moods</option>
                    {moods.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                  <button
                    disabled={!list.length}
                    onClick={() =>
                      open(list[Math.floor(Math.random() * list.length)])
                    }
                  >
                    <Dices />
                    Random pick
                  </button>
                </>
              )}
              {blogs && enabled("Community") && (
                <button
                  onClick={() =>
                    user
                      ? editor({ ...empty("Blogs"), status: "Pending" })
                      : show("auth")
                  }
                >
                  Write a post
                </button>
              )}
            </div>
            {grid(list)}
          </div>
        )}
      </main>
      <footer>
        OmniHub · DMCA disclaimer — All media streams from third-party
        providers. No media files are hosted on this server.
      </footer>
      {mode && (
        <Modal
          key={mode + id}
          close={close}
          dim={dim}
          wide={mode === "item" && !!active?.url?.startsWith("https:")}
        >
          {notice}
          {mode === "auth" ? (
            <Account email={user?.email} />
          ) : mode === "search" ? (
            <>
              <h2>Search OmniHub</h2>
              <input
                autoFocus
                ref={(el) => {
                  if (el) requestAnimationFrame(() => el.focus());
                }}
                placeholder="Games, movies, blogs, tools…"
                value={term}
                onChange={(e) => {
                  search(e.target.value);
                  move(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && matches[cursor]) {
                    e.preventDefault();
                    open(matches[cursor]);
                  }
                  if (e.key.startsWith("Arrow") && matches.length) {
                    e.preventDefault();
                    move(
                      (cursor +
                        (e.key === "ArrowUp" ? -1 : 1) +
                        matches.length) %
                        matches.length,
                    );
                  }
                }}
              />
              <div className="results">
                {matches.map((i, j) => (
                  <button
                    key={i.id}
                    ref={(el) => {
                      if (j === cursor)
                        el?.scrollIntoView({ block: "nearest" });
                    }}
                    className={cursor === j ? "primary" : ""}
                    onClick={() => open(i)}
                  >
                    {i.title} · {i.kind}
                  </button>
                ))}
                {!matches.length && "No results"}
              </div>
            </>
          ) : mode === "edit" && draft ? (
            <>
              <h2>{blogs ? "Community Pulse" : draft.kind + " editor"}</h2>
              <Editor
                item={draft}
                user={blogs}
                submit={async (i) => {
                  const done = await run(() => dataService.publish(i));
                  if (done) {
                    if (blogs) show("sent");
                    else close();
                  }
                }}
              />
            </>
          ) : mode === "sent" ? (
            <h2>Submitted for approval</h2>
          ) : (
            active && detail(active)
          )}
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <Root />
  </MotionConfig>,
);
