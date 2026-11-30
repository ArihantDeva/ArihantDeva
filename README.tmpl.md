<a href="https://arihantdeva.com"><img src="./assets/hero.svg" width="100%" alt="Arihant Deva: I build the machine an agent runs on."></a>

<p align="center">
  <a href="#l0--surface"><img src="./assets/nav-l0.svg" width="150" alt="L0 Surface"></a>
  <a href="#l1--now"><img src="./assets/nav-l1.svg" width="150" alt="L1 Now"></a>
  <a href="#l2--memory"><img src="./assets/nav-l2.svg" width="150" alt="L2 Memory"></a>
  <a href="#l3--judgment"><img src="./assets/nav-l3.svg" width="150" alt="L3 Judgment"></a>
  <a href="#l4--boundary"><img src="./assets/nav-l4.svg" width="150" alt="L4 Boundary"></a>
  <a href="#l5--hardware"><img src="./assets/nav-l5.svg" width="150" alt="L5 Hardware"></a>
</p>

<p align="center">
  <a href="https://arihantdeva.com">arihantdeva.com</a> ·
  <a href="https://www.linkedin.com/in/arihantdeva/">LinkedIn</a> ·
  <a href="https://x.com/DevaBuilds">X</a> ·
  <a href="https://blog.arihantdeva.com/blog">Writing</a> ·
  <a href="https://www.luminawearables.com/">Lumina</a> ·
  <a href="mailto:arihantdeva@gmail.com">Email</a>
</p>

## L0 · Surface

An agent is a model plus everything you put around it: somewhere to look things up, a way to tell a broken tool call from a slow one, a room it cannot walk out of, and eventually a body. I build those parts, in that order, and ship each one as MIT open source.

<img src="./assets/numbers.svg" width="100%" alt="By the numbers: {{STARS}} GitHub stars, {{NPM}} npm downloads a month, {{REPOS}} own public repos, 36,550 job boards mapped.">

<sub>As of {{DATE}}, from the public GitHub and npm APIs. <a href="#l1--now">↓ One layer down: L1 · Now</a></sub>

## L1 · Now

Two things are actually running.

The first is **Lumina**, a wearable band that picks up words you form silently, a whisper or just a mouth shape, decodes them on the device, and performs the intent inside software you already do not have to modify. Dry EMG, eight channels, no implant and no gel. The bench prototype decodes offline today; the band itself is in fabrication, so everything past that sentence is an engineering target rather than a measurement. Only text leaves the device.

The second is the machine around it. Six layers, each one a repository below:

<img src="./assets/stack.svg" width="100%" alt="The stack, top to bottom: surface, now, memory, judgment, boundary, hardware.">

Maybe more interesting than either: I run agents as a team rather than as one long conversation. Every step leaves an artifact the next step can check, and the guardrails, not the prompts, do the real work.

<img src="./assets/loop.svg" width="100%" alt="The agent loop: plan, build, review, verify, and around again.">

<sub><a href="#l2--memory">↓ One layer down: L2 · Memory</a></sub>

## L2 · Memory

An agent that cannot search its own history re-derives everything it knows, every session, and pays full price for it. Heimdall is the answer to that: a CPU-only index over every repository on the machine, with ranked retrieval and a trust verdict on every hit, so a stale path or a hallucinated match is visibly marked instead of confidently returned.

<p align="center">
  <a href="https://github.com/ArihantDeva/heimdall"><img src="./assets/card-heimdall.svg" width="410" alt="heimdall: agent memory that beats grep."></a>
  <a href="https://github.com/ArihantDeva/agent-partner"><img src="./assets/card-partner.svg" width="410" alt="agent-partner: a collaborative agent that never forgets you."></a>
</p>

The retrieval is the easy half. The half that took the work is deciding when a match should be trusted, which is why every result is scored `STRONG`, `WEAK` or `STALE` before an agent is allowed to act on it.

<sub><a href="#l3--judgment">↓ One layer down: L3 · Judgment</a></sub>

## L3 · Judgment

A failed tool call is a classification problem, not a reasoning problem. Most agents solve it by asking a frontier model what went wrong, which costs about 800 generated tokens and arrives too late to matter. Janus asks a 30B classifier instead, over four letter slots, in a single forward pass: no sampling, no chain of thought, milliseconds.

<p align="center">
  <a href="https://github.com/ArihantDeva/janus"><img src="./assets/card-janus.svg" width="410" alt="janus: calibrated tool-call failure prediction."></a>
  <a href="https://github.com/ArihantDeva/hunt"><img src="./assets/card-hunt.svg" width="410" alt="hunt: an open job-board explorer."></a>
</p>

The README keeps the negative results next to the positive ones, because a calibrated number that only appears when it flatters the method is marketing.

<sub><a href="#l4--boundary">↓ One layer down: L4 · Boundary</a></sub>

## L4 · Boundary

Memory and judgment are worthless if the process holding them can reach the network, the filesystem, or the user's own session. Aegis is the boundary: an ephemeral container, capabilities dropped, egress default-deny, plus an isolated VM for the macOS apps that refuse to live in Docker at all.

<p align="center">
  <a href="https://github.com/ArihantDeva/Aegis"><img src="./assets/card-aegis.svg" width="410" alt="Aegis: a hardened off-screen computer-use sandbox."></a>
</p>

<br>

| | |
| --- | --- |
| **Ephemeral by default** | container and network namespace are created per task and discarded with it |
| **Egress deny** | nothing leaves unless the task declared the destination first |
| **No host filesystem** | the sandbox sees its own tree, not yours |
| **Isolated VM** | native macOS automation runs in a disposable Tart VM |
| **Off-screen** | automation never takes the user's display, or their logged-in browser |

<sub><a href="#l5--hardware">↓ One layer down: L5 · Hardware</a></sub>

## L5 · Hardware

The bottom of the stack is not software. Lumina exists because the last input bottleneck is not typing speed, it is that forming the words and speaking them are two different acts, and everything built so far assumes the second one.

<p align="center">
  <a href="https://github.com/ArihantDeva/Lumina"><img src="./assets/card-lumina.svg" width="410" alt="Lumina: a wearable band that reads silently formed words."></a>
</p>

**Form:** an ear hook, with the sensor pad resting over the muscles of speech. No implant, no gel, no audio for the user to speak into.

**Honest status:** bench prototype decoding offline today, eight-channel dry EMG, band in fabrication. First users are the people for whom voice was never an option.

Read more at [luminawearables.com](https://www.luminawearables.com/).

<sub><a href="#l0--surface">↑ Back to the surface</a></sub>

## Everything else

Not every repository carries a layer. These are real, maintained, and less load-bearing:

| Repository | What it is |
| --- | --- |
| [hunt](https://github.com/ArihantDeva/hunt) | 36,550 company career boards discovered across Workday, Greenhouse, Lever, Ashby and iCIMS, behind a self-hosted FastAPI dashboard. MIT. |
| [agent-partner](https://github.com/ArihantDeva/agent-partner) | A collaborative agent with persistent, auditable memory and the same STRONG/WEAK honesty as heimdall. Gemini, GenAI SDK, Cloud Run. |
| [email-cli](https://github.com/ArihantDeva/email-cli) | IMAP and SMTP from the command line, JSON in and JSON out, keyring for credentials. |
| [nexus-pathfinder](https://github.com/ArihantDeva/nexus-pathfinder) | Autonomous global cargo routing. |
| [arihantdeva-profile](https://github.com/ArihantDeva/arihantdeva-profile) | This page, and the renderer that draws it. |

## Say hello

Working on agent runtimes, retrieval that has to be trusted, or hardware that has to work on a bench before it works on a wrist? Mail me, or find me on [LinkedIn](https://www.linkedin.com/in/arihantdeva/).

<sub><code>$ sudo hire me</code></sub>

<a href="https://github.com/ArihantDeva/arihantdeva-profile/blob/main/assets/terminal.svg"><img src="./assets/terminal.svg" width="100%" alt="A replay of the deva terminal: whoami, layers, a heimdall search, and sudo hire me."></a>

## How this page is made

Every image here is an SVG drawn by [`scripts/render.mjs`](./scripts/render.mjs) and committed as a file: no GIFs, no JavaScript, no image service, nothing fetched from a third party when you load it.

The palette is [arihantdeva.com](https://arihantdeva.com)'s own: its OKLCH tokens converted to sRGB by [`scripts/oklch.py`](./scripts/oklch.py), so the greys are warm rather than neutral and the accent is the same amber the site uses. The type is the site's two families as well: Instrument Serif for voice, JetBrains Mono for machinery.

Motion is ambient CSS that loops: a packet descends the stack one layer at a time, the loop diagram lights each stage as the highlight passes, the terminal retypes itself and starts over. With reduced motion turned on every image rests on its finished frame instead of disappearing.

The fonts are subset to the exact characters each image draws, which is why the whole page is under a megabyte rather than tens of megabytes of embedded type.

Numbers come from a public snapshot: [`scripts/stats.mjs`](./scripts/stats.mjs) reads the GitHub and npm APIs into [`data/stats.json`](./data/stats.json), and a scheduled workflow re-renders the images and this README from [`README.tmpl.md`](./README.tmpl.md) and commits the result.

Four gates run before anything commits, because "it looks fine" is not evidence:

| Gate | What it proves |
| --- | --- |
| [`verify-svg.py`](./scripts/verify-svg.py) | measures real font metrics to catch text that clips, spills past its panel, renders as tofu, or is crossed by another text run or a filled shape painted over it |
| [`verify-readme.py`](./scripts/verify-readme.py) | resolves every anchor with GitHub's actual slug algorithm, which preserves runs of hyphens (`## L0 · Surface` → `#l0--surface`) |
| [`sustain.mjs`](./scripts/sustain.mjs) | keeps an image open and samples it across a full cycle, so a one-shot entrance that finishes before you look fails the gate |
| [`typing-check.mjs`](./scripts/typing-check.mjs) | reads clip widths over time, so a terminal that snaps each line in at full width instead of typing it fails |

<p align="center">
  <sub>arihantdeva.com · built in public · <a href="#l0--surface">top</a></sub>
</p>
