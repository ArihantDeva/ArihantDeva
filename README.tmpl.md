<a href="https://arihantdeva.com"><img src="./assets/hero.svg" width="100%" alt="Arihant Deva: I build the machine an agent runs on. Memory, judgment, a boundary, and finally a band that reads the words you form without speaking them."></a>

<img src="./assets/numbers.svg" width="100%" alt="By the numbers: {{STARS}} GitHub stars, {{NPM}} npm downloads a month, 12 shipped projects, 36,550 job boards mapped.">

## Projects

Twelve systems, twelve motions.

<table>
<tr>
<td width="50%"><a href="https://www.luminawearables.com/"><img src="./assets/motif-lumina.svg" width="100%" alt="Lumina, Signal Chain: eight silent channels decoded on the device."></a></td>
<td width="50%"><a href="https://github.com/ArihantDeva/janus"><img src="./assets/motif-janus.svg" width="100%" alt="Janus, The Gate: a token approaches the guard and cannot pass."></a></td>
</tr>
<tr>
<td><a href="https://github.com/ArihantDeva/heimdall"><img src="./assets/motif-heimdall.svg" width="100%" alt="Heimdall, Index Surfacing: records surface a row at a time."></a></td>
<td><a href="https://github.com/ArihantDeva/Aegis"><img src="./assets/motif-aegis.svg" width="100%" alt="Aegis, Boundary Hold: the sandbox holds and the arrow out hits the wall."></a></td>
</tr>
<tr>
<td><a href="https://github.com/ArihantDeva/TrueSniper"><img src="./assets/motif-truesniper.svg" width="100%" alt="TrueSniper, Seat Lock: seats open, the sweep crosses them, one locks."></a></td>
<td><a href="https://github.com/ArihantDeva/hunt"><img src="./assets/motif-hunt.svg" width="100%" alt="Hunt, Board Field: thousands of company boards consolidating into one index."></a></td>
</tr>
<tr>
<td><img src="./assets/motif-artemis.svg" width="100%" alt="Artemis, Five Systems: five applicant systems feed one submission."></td>
<td><img src="./assets/motif-jarvis.svg" width="100%" alt="Jarvis, Wake Shape: the band hears a shape in the air, then answers."></td>
</tr>
<tr>
<td><img src="./assets/motif-content.svg" width="100%" alt="Content Engines, One To Many: one source splitting into four channels."></td>
<td><a href="https://github.com/ArihantDeva/nexus-pathfinder"><img src="./assets/motif-pathfinder.svg" width="100%" alt="Nexus Pathfinder, Route Lit: a graph traversed and the route lighting up behind it."></a></td>
</tr>
<tr>
<td><img src="./assets/motif-inquire.svg" width="100%" alt="Inquire, Grounded Answers: one question in, grounded answers back."></td>
<td><img src="./assets/motif-leviathan.svg" width="100%" alt="Leviathan, Record Kept: the first system, wound down and kept."></td>
</tr>
</table>

Everything else runs, or ran, and isn't public. The long version of each is on [the site](https://arihantdeva.com).

## Elsewhere

[arihantdeva.com](https://arihantdeva.com) · [Writing](https://blog.arihantdeva.com/blog) · [LinkedIn](https://www.linkedin.com/in/arihantdeva/) · [X](https://x.com/DevaBuilds) · [Email](mailto:arihantdeva@gmail.com)

## This page

Every image is a committed SVG, drawn by [`scripts/render.mjs`](./scripts/render.mjs) and
[`scripts/render-motifs.mjs`](./scripts/render-motifs.mjs), with the twelve project animations defined in
[`scripts/motif.mjs`](./scripts/motif.mjs). No GIFs, no image service, nothing fetched from a third party.
The palette is the site's own OKLCH tokens converted to sRGB by [`scripts/oklch.py`](./scripts/oklch.py);
the type is JetBrains Mono, subset per image and embedded.

Motion is ambient CSS that loops. Nothing is a one shot, so the frame you land on is mid cycle, and with
reduced motion on every image rests on its designed state rather than a blank one.

Numbers come from the GitHub and npm APIs ([`scripts/stats.mjs`](./scripts/stats.mjs)) and a scheduled
workflow re-renders the images and this README from [`README.tmpl.md`](./README.tmpl.md). Four gates run
before anything commits: font-metric geometry with paint-order occlusion
([`verify-svg.py`](./scripts/verify-svg.py)), GitHub's real anchor algorithm
([`verify-readme.py`](./scripts/verify-readme.py)), [`sustain.mjs`](./scripts/sustain.mjs) for motion that
actually loops, and [`typing-check.mjs`](./scripts/typing-check.mjs).

<sub>Rendered {{DATE}}.</sub>
