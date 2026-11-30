<a href="https://arihantdeva.com"><img src="./assets/hero.svg" width="100%" alt="Arihant Deva: I build the machine an agent runs on. Memory, judgment, a boundary, and finally a band that reads the words you form without speaking them."></a>

<img src="./assets/numbers.svg" width="100%" alt="By the numbers: {{STARS}} GitHub stars, {{NPM}} npm downloads a month, 12 shipped projects, 36,550 job boards mapped.">

## Projects

Every plate below is the schematic [arihantdeva.com](https://arihantdeva.com) draws for that project — the same
JSX, executed and committed as a file, not a redrawing. Same twelve projects, same statuses.

<table>
<tr>
<td width="50%"><a href="https://www.luminawearables.com/"><img src="./assets/schematic-lumina.svg" width="100%" alt="Lumina schematic: silent articulation to dry EMG to on-device decoder to resolved intent."></a></td>
<td width="50%"><a href="https://github.com/ArihantDeva/janus"><img src="./assets/schematic-janus.svg" width="100%" alt="Janus schematic: non-autoregressive guard staged ahead of every agent tool call."></a></td>
</tr>
<tr>
<td><a href="https://github.com/ArihantDeva/heimdall"><img src="./assets/schematic-heimdall.svg" width="100%" alt="Heimdall schematic: memory index, verdicts, and a single-writer reconciler."></a></td>
<td><a href="https://github.com/ArihantDeva/Aegis"><img src="./assets/schematic-aegis.svg" width="100%" alt="Aegis schematic: hardened off-screen sandbox with default-deny egress."></a></td>
</tr>
<tr>
<td><a href="https://github.com/ArihantDeva/truesniper"><img src="./assets/schematic-truesniper.svg" width="100%" alt="TrueSniper schematic: seat detection through to a held reservation."></a></td>
<td><a href="https://github.com/ArihantDeva/hunt"><img src="./assets/schematic-hunt.svg" width="100%" alt="Hunt schematic: ATS discovery, probe, and a self-hosted SQLite index of 36,550 boards."></a></td>
</tr>
<tr>
<td><img src="./assets/schematic-artemis.svg" width="100%" alt="Artemis schematic: discovery, tailoring, and submission across five applicant tracking systems."></td>
<td><img src="./assets/schematic-jarvis.svg" width="100%" alt="Jarvis schematic: hotword detection, wake, and a spoken response."></td>
</tr>
<tr>
<td><img src="./assets/schematic-content.svg" width="100%" alt="Content Engines schematic: one source, many channels."></td>
<td><a href="https://github.com/ArihantDeva/nexus-pathfinder"><img src="./assets/schematic-pathfinder.svg" width="100%" alt="Nexus Pathfinder schematic: traversal and pathfinding over a knowledge graph."></a></td>
</tr>
<tr>
<td><img src="./assets/schematic-inquire.svg" width="100%" alt="Inquire schematic: a research question, sources gathered, claims grounded."></td>
<td><img src="./assets/schematic-leviathan.svg" width="100%" alt="Leviathan schematic: the first system, now sunset."></td>
</tr>
</table>

Everything else runs, or ran, and isn't public. The long version of each is on [the site](https://arihantdeva.com).

## Elsewhere

[arihantdeva.com](https://arihantdeva.com) · [Writing](https://blog.arihantdeva.com/blog) · [LinkedIn](https://www.linkedin.com/in/arihantdeva/) · [X](https://x.com/DevaBuilds) · [Email](mailto:arihantdeva@gmail.com)

## This page

The hero and the numbers are drawn by [`scripts/render.mjs`](./scripts/render.mjs). The project plates are the
site's own: [`scripts/sync-schematics.mjs`](./scripts/sync-schematics.mjs) copies `Projects.jsx` and
`schematic-text.js` from arihantdeva.com, slices out the fourteen draw functions, and
[`scripts/render-schematics.mjs`](./scripts/render-schematics.mjs) executes them through a small React shim and
serialises the result to SVG. If the site's plates change, re-sync and re-render; this page follows the site
rather than approximating it.

Every image is a committed SVG — no GIFs, no image service, nothing fetched from a third party. The palette is
the site's own OKLCH tokens converted to sRGB by [`scripts/oklch.py`](./scripts/oklch.py); the type is its two
families, Instrument Serif and JetBrains Mono, subset per image and embedded. Motion is ambient CSS that loops,
and with reduced motion on every image rests on its finished frame.

Numbers come from the GitHub and npm APIs ([`scripts/stats.mjs`](./scripts/stats.mjs)) and a scheduled workflow
re-renders the images and this README from [`README.tmpl.md`](./README.tmpl.md). Four gates run before anything
commits: font-metric geometry with paint-order occlusion ([`verify-svg.py`](./scripts/verify-svg.py)), GitHub's
real anchor algorithm ([`verify-readme.py`](./scripts/verify-readme.py)),
[`sustain.mjs`](./scripts/sustain.mjs) for motion that actually loops, and
[`typing-check.mjs`](./scripts/typing-check.mjs).

<sub>Rendered {{DATE}}.</sub>
