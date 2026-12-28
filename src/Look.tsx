import { useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { Link, Notice } from "./App";
import { messageFrom, visitorId } from "./keys";

const SECONDS = 5;

type Step = "before" | "looking" | "where" | "what" | "truth" | "done";
type Verdict = "yes" | "partly" | "no";

export function Look({ slug }: { slug: string }) {
  const test = useQuery(api.tests.forVisitor, { slug });
  const start = useMutation(api.looks.start);
  const answer = useMutation(api.looks.answer);
  const mark = useMutation(api.looks.mark);
  const next = useQuery(api.tests.nextForStranger, { visitor: visitorId() });

  const [step, setStep] = useState<Step>("before");
  const [lookId, setLookId] = useState<Id<"looks"> | null>(null);
  const [seenBefore, setSeenBefore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [tap, setTap] = useState<{ x: number; y: number }>();
  const [purpose, setPurpose] = useState("");
  const [things, setThings] = useState(["", "", ""]);
  const [truth, setTruth] = useState<{ host: string; url: string; summary: string | null }>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  // The clock only starts once the whole picture is ready to show.
  const image = test?.image ?? null;
  useEffect(() => {
    if (image === null) return;
    const picture = new Image();
    picture.onload = () => setLoaded(true);
    picture.onerror = () => setProblem("The picture didn't load. Reload the page to try again.");
    picture.src = image;
  }, [image]);

  useEffect(() => {
    if (step !== "looking") return;
    const timer = setTimeout(() => setStep("where"), SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [step]);

  useEffect(() => {
    if (step !== "before") heading.current?.focus();
  }, [step]);

  if (test === undefined) return <p className="wait">Opening</p>;
  if (test === null) return <Notice title="No test here">Check the link, or ask for a new one.</Notice>;
  if (test.status === "failed")
    return <Notice title="This test didn't work">The site couldn't be opened, so there is nothing to look at.</Notice>;
  if (seenBefore)
    return <Notice title="You've had your five seconds">A second look isn't a first impression, so each person gets one.</Notice>;

  async function attempt(work: () => Promise<void>) {
    setBusy(true);
    setProblem("");
    try {
      await work();
    } catch (error) {
      setProblem(messageFrom(error));
    } finally {
      setBusy(false);
    }
  }

  const open = () =>
    attempt(async () => {
      const id = await start({ slug, visitor: visitorId() });
      if (id === null) return setSeenBefore(true);
      setLookId(id);
      setStep("looking");
    });

  const send = (event: FormEvent) => {
    event.preventDefault();
    void attempt(async () => {
      setTruth(await answer({ lookId: lookId!, visitor: visitorId(), purpose, remembered: things, tap }));
      setStep("truth");
    });
  };

  const judge = (verdict: Verdict) =>
    attempt(async () => {
      await mark({ lookId: lookId!, visitor: visitorId(), verdict });
      setStep("done");
    });

  const choose = (event: MouseEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    // Pressing Enter on the picture has no position, so it can't say where someone looked.
    if (event.detail === 0) return;
    setTap({ x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height });
    setStep("what");
  };

  const frame = `frame ${test.device}`;

  return (
    <section className={`look at-${step}`}>
      {step === "before" && (
        <div className="ready">
          <h1>You'll see a website for five seconds</h1>
          <p>Look at it the way you'd look at any site. Then three quick questions.</p>
          <button className="button big" onClick={open} disabled={!loaded || busy}>
            {loaded ? "Open my eyes" : test.status === "taking" ? "Taking the picture" : "Getting the picture"}
          </button>
        </div>
      )}

      {step === "looking" && image && (
        <div className="stage">
          <h1 ref={heading} tabIndex={-1} className="unseen">
            Look now
          </h1>
          <div className={frame}>
            <img src={image} alt="The website being tested" />
            <i className="lid upper" />
            <i className="lid lower" />
          </div>
          <div className="clock" style={{ animationDuration: `${SECONDS}s` }} />
        </div>
      )}

      {step === "where" && image && (
        <div className="stage">
          <h1 ref={heading} tabIndex={-1}>
            Tap where your eyes went first
          </h1>
          <div className={frame}>
            <button className="blurred" onClick={choose} aria-label="Blurred picture of the site. Tap where you looked first.">
              <img src={image} alt="" />
            </button>
          </div>
          <button className="plain" onClick={() => setStep("what")}>
            I'm not sure
          </button>
        </div>
      )}

      {step === "what" && (
        <form className="questions" onSubmit={send}>
          <h1 ref={heading} tabIndex={-1}>
            What was it for?
          </h1>
          <label>
            In a few words. A guess is useful too.
            <input
              value={purpose}
              onChange={(event) => setPurpose(event.target.value)}
              maxLength={200}
              required
              autoComplete="off"
            />
          </label>
          <fieldset>
            <legend>What do you remember seeing?</legend>
            {things.map((thing, index) => (
              <input
                key={index}
                aria-label={`Thing ${index + 1}`}
                placeholder={["A word", "a colour", "a picture"][index]}
                value={thing}
                maxLength={40}
                autoComplete="off"
                onChange={(event) => setThings(things.map((old, i) => (i === index ? event.target.value : old)))}
              />
            ))}
          </fieldset>
          <button className="button" disabled={busy || purpose.trim() === ""}>
            Show me the answer
          </button>
        </form>
      )}

      {step === "truth" && truth && image && (
        <div className="truth">
          <div>
            <h1 ref={heading} tabIndex={-1}>
              It was {truth.host}
            </h1>
            <dl>
              <dt>You said</dt>
              <dd>{purpose}</dd>
              <dt>The site says</dt>
              <dd>{truth.summary ?? "Not much. It has no description of itself, so go by the picture."}</dd>
            </dl>
            <h2>Did you have it right?</h2>
            <div className="verdicts">
              <button className="yes" onClick={() => judge("yes")} disabled={busy}>
                Yes
              </button>
              <button className="partly" onClick={() => judge("partly")} disabled={busy}>
                Partly
              </button>
              <button className="no" onClick={() => judge("no")} disabled={busy}>
                No
              </button>
            </div>
          </div>
          <div className={frame}>
            <img src={image} alt={`${truth.host} as you saw it`} />
          </div>
        </div>
      )}

      {step === "done" && (
        <div className="ready">
          <h1 ref={heading} tabIndex={-1}>
            Thanks, that's sent
          </h1>
          <p>The person who made this test can see your answer now. They don't know who you are.</p>
          <div className="row">
            <Link to="/" className="button">
              Test a website of your own
            </Link>
            {next && <Link to={`/look/${next}`}>Look at another</Link>}
          </div>
        </div>
      )}

      <p className="problem" role="alert">
        {problem}
      </p>
    </section>
  );
}
