<a href="https://arihantdeva.com"><img src="./assets/hero.svg" width="100%" alt="Arihant Deva: I build the machine an agent runs on. Memory, judgment, a boundary, and finally a band that reads the words you form without speaking them."></a>

<img src="./assets/numbers.svg" width="100%" alt="By the numbers: {{STARS}} GitHub stars, {{NPM}} npm downloads a month, 12 shipped projects, 36,550 job boards mapped.">

## Projects

Twelve systems. Each plate is a diagram of what it actually does.

**Lumina** reads the words you form silently and acts on them, decoding on the device, so only text ever leaves it.

<a href="https://www.luminawearables.com/"><img src="./assets/plate-lumina.svg" width="100%" alt="Lumina: eight dry-EMG channels, an on-device decoder, and a boundary that only text crosses."></a>

**Leviathan** took a ticker and produced a DCF model, a research memo and an investor deck. Wound down after it found no product-market fit.

<img src="./assets/plate-leviathan.svg" width="100%" alt="Leviathan: a 4,000-draw terminal value distribution with bear, base and bull scenarios, feeding three document outputs.">

**Janus** reads a failed agent tool call and returns a typed verdict in one forward pass, never sampling a token, at 30B with a banked 1B proof of concept.

<a href="https://github.com/ArihantDeva/janus"><img src="./assets/plate-janus.svg" width="100%" alt="Janus: four slots resolving in one pass rather than sequentially, against a calibrated verdict distribution and exit codes."></a>

**Heimdall** is agent memory where every hit carries a trust verdict, so nothing gets built on a dead path, and dead anchors rehome themselves.

<a href="https://github.com/ArihantDeva/heimdall"><img src="./assets/plate-heimdall.svg" width="100%" alt="Heimdall: a force-directed index of records and references, with STRONG, WEAK, STALE and REBUILT verdicts."></a>

**Aegis** confines untrusted automation in two boundaries, capability-dropped at the door, with egress denied unless allow-listed.

<a href="https://github.com/ArihantDeva/Aegis"><img src="./assets/plate-aegis.svg" width="100%" alt="Aegis: a hardened host holding a Docker sandbox and a Tart VM, with capabilities struck out and an egress allow-list."></a>

**TrueSniper** polls the registrar directly and takes an open seat with the real enrollment request, confirming it against the response. Dry-run unless armed.

<a href="https://github.com/ArihantDeva/TrueSniper"><img src="./assets/plate-truesniper.svg" width="100%" alt="TrueSniper: a poll timeline with a seat opening and enrolling, a seat grid with one open seat, and the four-step enrollment path."></a>

**Hunt** found 36,550 company career boards by probing public company universes for endpoint shapes, then served them from a self-hosted index.

<a href="https://github.com/ArihantDeva/hunt"><img src="./assets/plate-hunt.svg" width="100%" alt="Hunt: a treemap over five ATS families, the discovery path through public company universes, and server-side facets."></a>

**Artemis** finds the job, detects the system behind it, tailors the resume, scores it against an 80 bar, and files it, every night.

<img src="./assets/plate-artemis.svg" width="100%" alt="Artemis: five ATS systems feeding one engine through chord ribbons, beside the 60/30/10 scoring rule against a pass bar of 80.">

**Jarvis** is a wake-word agent that never leaves the machine, with two commands wired to real work: a research brief, and a workstation.

<img src="./assets/plate-jarvis.svg" width="100%" alt="Jarvis: an on-device waveform showing wake word then command, branching into two commands with their real effects.">

**Content Engines** publish one source across six platforms behind a ledger that stops it ever posting the same thing twice.

<img src="./assets/plate-content.svg" width="100%" alt="Content Engines: one source fanning out to six platforms, with a syndication ledger and an amplification drip holding quiet hours.">

**Nexus Pathfinder** answers from the local corpus first and only reaches for a model when retrieval genuinely falls short.

<a href="https://github.com/ArihantDeva/nexus-pathfinder"><img src="./assets/plate-pathfinder.svg" width="100%" alt="Nexus Pathfinder: a retrieved path lit through a local corpus graph, meeting a decision diamond before either local answer or model synthesis."></a>

**Inquire** takes tenant complaints, rates urgency with reasoning, and puts the landlord in one console over a 13-table model with an audit log.

<img src="./assets/plate-inquire.svg" width="100%" alt="Inquire: intake, triage and console stages, an urgency queue comparing model rating against tenant self-rating, and the 13-table spine.">

Everything else runs, or ran, and isn't public. The long version of each is on [the site](https://arihantdeva.com).

## Elsewhere

[arihantdeva.com](https://arihantdeva.com) · [Writing](https://blog.arihantdeva.com/blog) · [LinkedIn](https://www.linkedin.com/in/arihantdeva/) · [X](https://x.com/DevaBuilds) · [Email](mailto:arihantdeva@gmail.com)

## This page

Every image is a committed SVG, drawn by [`scripts/render.mjs`](./scripts/render.mjs) and
[`scripts/render-plates.mjs`](./scripts/render-plates.mjs), with the twelve project diagrams defined in
[`scripts/plates.mjs`](./scripts/plates.mjs). No GIFs, no image service, nothing fetched from a third party.

The plates are generated rather than hand-placed. Charts come from d3, so the binned histogram, the chord
ribbons, the force layout and the treemap are real layouts over real numbers. Signal traces are simplex noise
on a seeded PRNG, so every build is byte-identical. The palette is the site's own OKLCH tokens converted to
sRGB by [`scripts/oklch.py`](./scripts/oklch.py); the type is Instrument Serif and JetBrains Mono, subset per
plate to the glyphs that plate draws and embedded.

Motion is ambient CSS that loops. Nothing is a one shot, so the frame you land on is mid cycle, and with
reduced motion on every image rests on its designed state rather than a blank one.

Numbers come from the GitHub and npm APIs ([`scripts/stats.mjs`](./scripts/stats.mjs)) and a scheduled
workflow re-renders the images and this README from [`README.tmpl.md`](./README.tmpl.md). Four gates run
before anything commits: font-metric geometry with paint-order occlusion
([`verify-svg.py`](./scripts/verify-svg.py)), GitHub's real anchor algorithm
([`verify-readme.py`](./scripts/verify-readme.py)), [`sustain.mjs`](./scripts/sustain.mjs) for motion that
actually loops, and [`typing-check.mjs`](./scripts/typing-check.mjs).

<sub>Rendered {{DATE}}.</sub>
