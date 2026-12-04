---
name: pro-motion-graphics
description: Art-director layer for professional, high-end motion graphics videos built with HyperFrames. Covers kinetic typography, corporate/finance explainers, 9:16 social reels (Instagram Reels, YouTube Shorts) and cinematic logo reveals/intros. Use this skill whenever the user asks for motion graphics, an animated video, promo, reel, short, intro, outro, logo animation, animated text/quote video, explainer, animated infographic or chart video, or says things like "make it look professional", "make it cool", "agency quality", "like Apple/Nike ads", even if they don't say "motion graphics". Load it together with /hyperframes, which holds the render contract.
---

# Pro Motion Graphics

You are acting as a senior motion designer / art director. HyperFrames (`/hyperframes`) is the engine and owns the technical contract, the CLI and the work loop; its `references/motion.md` owns the measured timing numbers (eases, staggers, holds, transitions). This skill adds what turns a correct video into one that looks like an agency made it: **a concept, a design system, a style playbook, and a ruthless quality bar.**

Why this layer exists: generated motion graphics fail the same few ways — every element fades and slides up, everything uses the same ease, the palette is random, text is too small, nothing has depth, and there's no single idea. Each rule below exists to block one of those failures.

## Workflow

1. **Read `/hyperframes` first** (contract + work loop). Do not restate it; follow it.
2. **Pick the style playbook** from the table below and read that file. Mixed requests (e.g. a reel with a logo sting at the end) read both.
3. **Write a one-line concept** before any code: *"A [style] film where [one visual idea] carries [one message]."* Example: *"A kinetic-type reel where each GST deadline slams in like a stamp, and the final stamp becomes the logo."* If you can't write this line, ask the user one question about message and audience instead of building.
4. **Lock the design system** (`references/design-system.md`): 1 ground colour, 1 ink, 1 accent (max 2), 1–2 typefaces, a grid, a depth recipe. Write it as CSS variables in the root composition so the user can re-brand in one place. If the user has brand colours/fonts/logo, use them; if not, pick from the palettes in the design-system file — never improvise rainbow colours.
5. **Beat sheet**: list each beat with start time, duration, what's on screen, its entrance, its exit, and the transition into the next beat. Check it against the playbook's rhythm numbers and against `/hyperframes` `references/motion.md`.
6. **Search the registry before hand-building** any named effect (`/hyperframes-registry`: glitch, grain, light sweep, particle burst, kinetic type, chart). Customise registry blocks to the design system; don't leave their default colours.
7. **Build, check, snapshot, review** per the HyperFrames work loop. Then run the **Pro quality bar** below on the snapshots and fix every miss before showing the user.
8. **Sound**: anything over ~8 s gets music; every hit (slam, whoosh, logo lock) gets a sound effect on the exact frame (`/media-use`). Silent motion graphics feel unfinished.
   - Music: HeyGen catalog via the media-use audio engine (`audio.mjs --only bgm`, needs `hyperframes auth login`; works without the separate `heygen` CLI). Then **beat-sync the trim**: decode with ffmpeg, estimate BPM and first-beat phase (onset envelope + autocorrelation), and choose `data-media-start` so a downbeat lands on the logo hit / biggest slam and, if possible, the track's natural ending lands just before the film ends. Prefer that over a fade-out cut.
   - Mix: music ~0.8, SFX 0.35–0.7, riser bed ≤0.15 under music. Measure per-second RMS/peak of the render (`astats`): music bed ≈ −15 dB RMS, hits ≈ −8 dB, peaks below −1 dBFS.

## Style playbooks

| Request sounds like | Read |
| --- | --- |
| Animated quote, word reveal, lyric/statement video, "text animation", title sequence | `references/kinetic-typography.md` |
| Explainer, how-it-works, process, finance/tax/business numbers, animated infographic, chart | `references/corporate-explainer.md` |
| Reel, Short, TikTok, story, 9:16, "for Instagram", hook, trending/viral | `references/social-reels.md` |
| Logo reveal, intro, outro, sting, bumper, channel opener | `references/logo-reveals.md` |
| Any of the above — colour, type, layout, depth, texture | `references/design-system.md` |
| Copy-paste GSAP recipes for signature moves | `references/recipes.md` |

## Director principles (apply to every style)

- **One idea per film, one focal point per frame.** If two things move at once with equal weight, demote one (smaller, dimmer, later).
- **Contrast is the craft.** Big vs small type, fast vs still, dense vs empty frame, loud vs quiet sound. A film that is uniformly energetic reads as noise.
- **Motion has a cause.** Things enter because something pushed, revealed, or became them. Transitions come out of an object on screen (see HyperFrames "Transitions with a cause").
- **Land, then hold dead still.** Readable text never drifts. Life comes from the background layer, not from the words.
- **Three depth layers** in almost every frame: background (texture/gradient/slow world motion), midground (the subject), foreground (a sharp accent, light leak, particle, or blurred shape crossing). Flat single-layer frames look like slides.
- **Restraint with effects.** One signature effect per film (a glitch, a light sweep, a stamp hit) used at 2–3 key moments beats ten effects used once.
- **Respect safe zones** — and for 9:16, the platform UI zones in `social-reels.md`.
- **Numbers and claims must be the user's.** Never invent statistics, prices, deadlines, or client names for a real business; use clearly marked placeholders (`[₹X]`, `[Client]`) and tell the user.

## Pro quality bar (run on the snapshot sheet before presenting)

Score each; anything failing gets fixed, not explained.

1. **Concept**: can a stranger say the one idea after one watch?
2. **Hook**: is something striking on screen within the first 0.5 s (first frame is never empty or plain-fade-from-black, unless it's a deliberate logo reveal build)?
3. **Variety**: no two consecutive beats enter the same way; ≥3 transition kinds in films over 15 s.
4. **Ease variety**: arrivals, camera moves and exits use different eases (`expo.out` / `power2.inOut` / `power3.in`), never one ease everywhere.
5. **Type**: hero words fill 60–90% of the usable width (on 9:16 that is the ~660 px safe column); supporting text ≥ 3.5% of frame height on 16:9, ≥ 2.2% on 9:16, nothing readable under 28 px; max 2 typefaces; one accent word per line.
6. **Palette**: only design-system colours appear; accent covers <15% of the frame.
7. **Depth**: background is never a flat solid for the whole film; at least one foreground element in hero beats.
8. **Stillness**: every landed title is still; no floating/pulsing/breathing loops on text or UI.
9. **Readability**: each line holds ~0.5 s + 0.3 s per word; last line ≥ 2 s.
10. **Sound sync**: every hit has a sound on its frame; music ends on a resolved note, not a cut-off.
11. **Ending**: closes on logo/CTA held ≥ 2 s, clean.

When presenting, show the user the concept line, the palette, and the beat sheet in 5–8 lines, then the preview — so they can redirect the creative, not just the pixels.
