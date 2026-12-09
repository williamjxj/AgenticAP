# AgenticAP explainer video

This folder contains the published video deliverables. The editable OpenMontage project and stage artifacts were generated in the gitignored `output/agenticap-explainer/` workspace.

| File | Purpose |
| --- | --- |
| [`agenticap-intro.mp4`](./agenticap-intro.mp4) | H.264/AAC video, 1920×1080, 30 fps, 66.816 seconds |
| [`agenticap-intro-poster.jpg`](./agenticap-intro-poster.jpg) | README cover image linking to the hosted video player |
| [`agenticap-intro.en.srt`](./agenticap-intro.en.srt) | English subtitle sidecar; captions are also rendered into the video |

## Tools used

- **OpenMontage** managed the research, proposal, script, scene plan, assets, edit decisions, render, and review checkpoints. The selected pipeline was `animation`; the selected visual approach was a custom Remotion composition in `atelier` mode.
- **Ollama** with `qwen2.5:7b-instruct` helped draft the English narration. The final script was edited and checked against the project README, architecture diagrams, and `ai-invoices/docs` before recording.
- **Remotion** rendered six original vector-motion scenes authored in React/TypeScript. No MoneyPrinterTurbo, ComfyUI, generated stock footage, or paid image/video APIs were used.
- **Edge TTS** generated one narration MP3 per script section with `en-US-AndrewNeural` at `-8%` rate. The free neural TTS service requires network access; no API key was used.
- An existing ambient track from OpenMontage's Pixabay media library was mixed under the narration at low volume with fades.
- **FFmpeg / ffprobe** supported media probing, frame extraction, and output review. Remotion rendered through the installed local Chrome executable because downloading Remotion's Chromium was unavailable in the restricted network environment.

## Production workflow

1. **Research and scope:** Read the public AgenticAP repository, its architecture-diagram page, and the checked-out project's README/docs. Keep the video within current capabilities; approvals, ERP handoff, and payment remain roadmap items.
2. **Proposal and script:** OpenMontage recorded the audience, concept, factual sources, voice approach, and six timestamped narration sections. Durations were set from measured narration lengths, not estimated from text alone.
3. **Narration and assets:** Generate each section with Edge TTS. Copy narration and the selected music into the Remotion project's `public/` directory so Remotion can resolve them with `staticFile()`.
4. **Animation:** Author `Composition.tsx` and `Root.tsx` as a hand-built Remotion composition. The six scenes show mixed-format intake, duplicate control and routing, schema extraction, validation and human review, the semantic-search/SQL boundary, and a source-linked answer. The lower caption band uses the reviewed script text.
5. **Render:** Run OpenMontage's `VideoCompose` with `operation: "render"`, `render_runtime: "remotion"`, and `composition_mode: "atelier"`. Supply the edit decisions, asset manifest, proposal packet, script text, project entry, props, art direction, and project-local public directory. The OpenMontage project README in the generated workspace contains a starter call.
6. **Review:** Probe the MP4 with ffprobe, sample frames across all six scenes, and check narration/music presence, clipping, captions, and proposal/runtime consistency. The recorded final review passed.
7. **README playback:** The MP4 is also uploaded to GitHub as a user attachment. The root README links its poster JPG to that hosted attachment; the repository MP4 remains available as a download. Uploading the attachment and rendering the video are separate steps.

## Reproduction workspace

The complete run record is under `output/agenticap-explainer/` (ignored by the repository), including `artifacts/research_brief.json`, `proposal_packet.json`, `script.json`, `scene_plan.json`, `asset_manifest.json`, `edit_decisions.json`, `final_review.json`, and `render_report.json`. The editable composition is under `output/agenticap-explainer/projects/agenticap-explainer/`.

To make another episode, repeat the OpenMontage pipeline with fresh research and proposal artifacts, then replace the script, scene props, artwork, narration, and music. Keep the renderer and project-local media paths aligned with `edit_decisions.json`; re-run the visual/audio review after every final render. Do not copy the existing script's factual claims to another project without checking their sources.
