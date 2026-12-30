import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../convex/_generated/api";
import { Notice } from "./App";
import { ownerKeyFor } from "./keys";
import { countWords } from "./words";

const VERDICTS = { yes: "Got it", partly: "Partly", no: "Missed it" };

export function Results({ slug }: { slug: string }) {
  const [ownerKey] = useState(() => ownerKeyFor(slug));
  const test = useQuery(api.tests.results, ownerKey === null ? "skip" : { slug, ownerKey });

  if (ownerKey === null || test === null)
    return (
      <Notice title="These results are private">
        Open the private results link, or use the browser the test was made in.
      </Notice>
    );
  if (test === undefined) return <p className="wait">Opening</p>;
  if (test.status === "failed") return <Notice title="No picture this time">{test.error}</Notice>;
  if (test.status === "taking")
    return (
      <section className="notice">
        <h1>Opening {test.host}</h1>
        <p role="status">We're taking its picture and reading what it says. This usually takes under a minute.</p>
        <div className="developing" />
      </section>
    );

  const marked = test.answers.filter((answer) => answer.verdict !== null);
  const count = (verdict: keyof typeof VERDICTS) =>
    marked.filter((answer) => answer.verdict === verdict).length;
  const words = countWords(test.answers);
  const most = words[0]?.count ?? 1;
  const taps = test.answers.filter((answer) => answer.tap !== null);

  return (
    <div className="results">
      <section className="score">
        <h1>
          {marked.length === 0 ? (
            test.answers.length > 0 ? (
              "The first answer is in"
            ) : test.lookingNow > 0 ? (
              "Someone is looking"
            ) : (
              "Nobody has looked yet"
            )
          ) : (
            <>
              {count("yes")} of {marked.length} understood {test.host}
            </>
          )}
        </h1>
        {marked.length > 0 && (
          <div className="bar">
            {(["yes", "partly", "no"] as const).map(
              (verdict) =>
                count(verdict) > 0 && (
                  <div key={verdict} className={verdict} style={{ flexGrow: count(verdict) }}>
                    {VERDICTS[verdict]} {count(verdict)}
                  </div>
                ),
            )}
          </div>
        )}
        <p className="now" role="status">
          {test.lookingNow > 0 &&
            `${test.lookingNow} ${test.lookingNow === 1 ? "person is" : "people are"} looking right now`}
        </p>
      </section>

      <Share slug={slug} ownerKey={ownerKey} />

      <section className="seen">
        <div>
          <h2>Where their eyes went first</h2>
          <div className={`frame ${test.device}`}>
            <img src={test.image ?? ""} alt={`Screenshot of ${test.host}`} />
            {taps.map(({ id, tap }) => (
              <i key={id} className="tap" style={{ left: `${tap!.x * 100}%`, top: `${tap!.y * 100}%` }} />
            ))}
          </div>
          {taps.length === 0 && <p>Each person's tap will show here as a ring.</p>}
        </div>
        <div>
          <h2>What stuck</h2>
          {words.length === 0 ? (
            <p>The things people remember, biggest first.</p>
          ) : (
            <ul className="words">
              {words.map(({ thing, count }) => (
                <li key={thing} style={{ fontSize: `${1 + (count / most) * 1.5}rem` }}>
                  {thing}
                  {count > 1 && <small> {count}</small>}
                </li>
              ))}
            </ul>
          )}
          {test.summary && (
            <>
              <h2>What the site says it is</h2>
              <p>{test.summary}</p>
            </>
          )}
        </div>
      </section>

      {test.answers.length > 0 && (
        <section>
          <h2>What they thought it was for</h2>
          <ul className="guesses">
            {test.answers.map((answer) => (
              <li key={answer.id}>
                <span>{answer.purpose}</span>
                <b className={answer.verdict ?? "unmarked"}>
                  {answer.verdict ? VERDICTS[answer.verdict] : "Not marked"}
                </b>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Share({ slug, ownerKey }: { slug: string; ownerKey: string }) {
  const [copied, setCopied] = useState("");
  const link = `${location.origin}/look/${slug}`;
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(`${what} copied`);
    } catch {
      setCopied(`Copy it by hand: ${text}`);
    }
  };
  return (
    <section className="share">
      <h2>Send this to people who've never seen the site</h2>
      <div className="row">
        <code>{link}</code>
        <button className="button" onClick={() => copy(link, "Test link")}>
          Copy link
        </button>
        <button
          className="plain"
          onClick={() => copy(`${location.origin}/results/${slug}#key=${ownerKey}`, "Private results link")}
        >
          Copy private results link
        </button>
      </div>
      <p role="status">{copied}</p>
    </section>
  );
}
