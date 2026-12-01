## Projects

One animated sheet. It opens with the headline and the numbers, then twelve systems at full size, each diagram directly below the paragraph that explains it.

<a href="https://arihantdeva.com"><img src="./assets/profile.svg" width="100%" alt="Arihant Deva: the headline, the numbers, and all twelve systems drawn as animated diagrams: Lumina, Leviathan, Janus, Heimdall, Aegis, TrueSniper, Hunt, Artemis, Jarvis, Content Engines, Nexus Pathfinder and Inquire."></a>


**Lumina.** A wristband that reads the words you form in your mouth without speaking them. The decoding runs on the band itself, so the sound of your voice never leaves your arm, and only the finished instruction is sent onward.

**Leviathan.** An equity research platform: give it a company and it produced a valuation spreadsheet, a written report and a slide deck. It modelled the valuation four thousand different ways to show a range instead of one confident number. It never found enough paying users and was wound down.

**Janus.** When an agent's tool call fails, something has to decide whether the call was wrong or the input was. Janus reads the failure and answers with one of three named verdicts, and it is calibrated, so the confidence it reports matches how often it is actually right.

**Heimdall.** A memory layer for coding agents, so a new session can find what an older one already worked out instead of starting over. Every result carries a trust label saying whether the file behind it still exists, which stops an agent from confidently acting on something that was deleted months ago.

**Aegis.** A cage for running an untrusted agent. Two separate enclosures hold it, one for web work and one for the native machine, and neither can reach the file system or the network beyond an explicit allow list, so a misbehaving agent has nowhere to go.

**TrueSniper.** A tool that watches a university course registration system and takes a seat the moment one frees up. It asks the registrar directly rather than reading the web page, and confirms the enrollment against the registrar's own reply. It does nothing until explicitly armed.

**Hunt.** A searchable index of thirty six thousand company job boards, discovered by testing which address pattern each company's careers page answers on. You run it yourself, so the whole index sits on your own machine and nothing is sent anywhere.

**Artemis.** An application engine that runs overnight: it finds a job posting, works out which screening system the employer uses, and rewrites a resume to match the posting. It then scores that resume against a pass mark before filing it, and refuses to send one that scores below the mark.

**Jarvis.** A voice assistant that runs entirely on the machine it is installed on, waiting for a wake word and sending no audio outward. Two spoken commands are wired to real work: one produces a written research brief, the other opens a working environment with music already playing.

**Content Engines.** One piece of writing, published to six different platforms, each of which needs its own format and login. A running record of what was already sent stops the same piece from ever going out twice, and posting pauses outside working hours on purpose.

**Nexus Pathfinder.** A question answering tool for supply chain crises that reads its own local document collection before anything else. If the answer is genuinely in there, it comes back without contacting a remote service at all, and only a question the collection cannot answer is passed to a large language model.

**Inquire.** A complaint intake tool for small landlords: a tenant describes a problem, and the system rates how urgent it looks while showing its reasoning. The landlord sees the queue in one place, can overrule any rating, and every change is recorded.
Everything else runs, or ran, and isn't public. The long version of each is on [the site](https://arihantdeva.com).

## Elsewhere

[arihantdeva.com](https://arihantdeva.com) · [Writing](https://blog.arihantdeva.com/blog) · [LinkedIn](https://www.linkedin.com/in/arihantdeva/) · [X](https://x.com/DevaBuilds) · [Email](mailto:arihantdeva@gmail.com)

## This page

The page is one committed SVG. [`scripts/render.mjs`](./scripts/render.mjs) draws the headline and the
numbers, [`scripts/plates.mjs`](./scripts/plates.mjs) defines the twelve project diagrams, and
[`scripts/render-sheet.mjs`](./scripts/render-sheet.mjs) composes everything into a single
[`assets/profile.svg`](./assets/profile.svg) at full size. One file means one shared set of embedded fonts
instead of a copy per image, which is why the whole page is 246 KB. No GIFs, no image service, nothing fetched
from a third party.

Each explanation is plain English on purpose: no abbreviation a reader would have to look up, so the project is
understandable without knowing anything about the project. The text wraps against the real width of every
character in the font, read from the font file itself by [`scripts/font-metrics.py`](./scripts/font-metrics.py),
so a longer explanation moves the rule down instead of running past it.

The diagrams are generated rather than hand-placed. Charts come from d3, so the histogram, the ribbons, the
network layouts and the nested rectangles are real layouts over real numbers. Signal traces are generated noise
on a fixed seed, so every build is byte-identical. The palette is the site's own colour tokens converted to sRGB
by [`scripts/oklch.py`](./scripts/oklch.py); the type is Instrument Serif and JetBrains Mono, cut down per plate
to only the letters that plate uses, and embedded.

Motion is ambient CSS that loops: 201 animations across 30 distinct motions, every one of them live at once
in the single sheet. Nothing is a one shot, so the frame you land on is mid cycle, and a slow band of light
slides down the whole document so it moves as one surface rather than twelve loops that happen to share a
page. With reduced motion on, every element rests on its designed state rather than a blank one.

Numbers come from the GitHub and npm APIs ([`scripts/stats.mjs`](./scripts/stats.mjs)) and a scheduled
workflow re-renders the images and this README from [`README.tmpl.md`](./README.tmpl.md). Four gates run
before anything commits: font-metric geometry with paint-order occlusion
([`verify-svg.py`](./scripts/verify-svg.py)), GitHub's real anchor algorithm
([`verify-readme.py`](./scripts/verify-readme.py)), [`sustain.mjs`](./scripts/sustain.mjs) for motion that
actually loops, and [`typing-check.mjs`](./scripts/typing-check.mjs).

<sub>Rendered {{DATE}}.</sub>
