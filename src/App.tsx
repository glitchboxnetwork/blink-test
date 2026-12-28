import { useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { Home } from "./Home";
import { Look } from "./Look";
import { Results } from "./Results";

const MOVED = "blink:moved";

export function go(path: string) {
  history.pushState(null, "", path);
  dispatchEvent(new Event(MOVED));
  scrollTo(0, 0);
}

function subscribe(changed: () => void) {
  addEventListener("popstate", changed);
  addEventListener(MOVED, changed);
  return () => {
    removeEventListener("popstate", changed);
    removeEventListener(MOVED, changed);
  };
}

export function Link({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  const follow = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    go(to);
  };
  return (
    <a href={to} className={className} onClick={follow}>
      {children}
    </a>
  );
}

export function App() {
  const path = useSyncExternalStore(subscribe, () => location.pathname);
  const [, page, slug] = path.split("/");
  return (
    <>
      <header className="top">
        <Link to="/" className="name">
          Blink Test
        </Link>
      </header>
      <main>
        {page === "look" && slug ? (
          <Look key={slug} slug={slug} />
        ) : page === "results" && slug ? (
          <Results key={slug} slug={slug} />
        ) : page ? (
          <Notice title="Nothing here">That page doesn't exist.</Notice>
        ) : (
          <Home />
        )}
      </main>
    </>
  );
}

export function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className="notice">
      <h1>{title}</h1>
      <p>{children}</p>
      <Link to="/" className="button">
        Test a website
      </Link>
    </section>
  );
}
