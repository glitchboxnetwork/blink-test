import { useMutation, useQuery } from "convex/react";
import { useState, type FormEvent } from "react";
import { api } from "../convex/_generated/api";
import { go, Link } from "./App";
import { messageFrom, newOwnerKey, rememberTest, visitorId } from "./keys";

export function Home() {
  const create = useMutation(api.tests.create);
  const next = useQuery(api.tests.nextForStranger, { visitor: visitorId() });
  const [address, setAddress] = useState("");
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem("");
    const ownerKey = newOwnerKey();
    try {
      const slug = await create({ address, device, visitor: visitorId(), ownerKey });
      rememberTest(slug, ownerKey);
      go(`/results/${slug}`);
    } catch (error) {
      setProblem(messageFrom(error));
      setBusy(false);
    }
  }

  return (
    <div className="home">
      <h1 className="chart">
        <span>Five</span> <span>seconds</span> <span>is all your</span>{" "}
        <span>website gets before</span> <span>people decide what it is</span>
      </h1>

      <form className="ask" onSubmit={submit} noValidate>
        <label htmlFor="address">Website to test</label>
        <div className="address">
          <input
            id="address"
            type="url"
            inputMode="url"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="yourshop.com"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            aria-invalid={problem !== ""}
            aria-describedby="address-problem"
          />
          <button className="button" disabled={busy}>
            {busy ? "Starting" : "Make a test"}
          </button>
        </div>
        <p id="address-problem" className="problem" role="alert">
          {problem}
        </p>
        <fieldset className="choice">
          <legend>Show it as</legend>
          {(["desktop", "phone"] as const).map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="device"
                checked={device === option}
                onChange={() => setDevice(option)}
              />
              {option === "desktop" ? "Computer" : "Phone"}
            </label>
          ))}
        </fieldset>
        <p className="hint">Choose Phone if people will open your link on their phones.</p>
      </form>

      <div className="how">
        <p>
          You get a link to send to people. They see your site for five seconds, then tell you what it
          was for, what they remember and where they looked. Each answer lands on your page the moment
          it's sent.
        </p>
        {next && (
          <p>
            <Link to={`/look/${next}`}>Try being the one who looks</Link>
          </p>
        )}
      </div>
    </div>
  );
}
