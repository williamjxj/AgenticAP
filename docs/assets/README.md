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

![Seven-stage AgenticAP video production workflow](./agenticap-video-production-workflow.png)

[Open the standalone workflow diagram](./agenticap-video-production-workflow.html).

The flow runs from verified project research to a hosted video. Its focal stage is the custom Remotion animation; GitHub attachment hosting is a separate publishing step after rendering.

## Reproduction workspace

The complete run record is under `output/agenticap-explainer/` (ignored by the repository), including `artifacts/research_brief.json`, `proposal_packet.json`, `script.json`, `scene_plan.json`, `asset_manifest.json`, `edit_decisions.json`, `final_review.json`, and `render_report.json`. The editable composition is under `output/agenticap-explainer/projects/agenticap-explainer/`.

To make another episode, repeat the OpenMontage pipeline with fresh research and proposal artifacts, then replace the script, scene props, artwork, narration, and music. Keep the renderer and project-local media paths aligned with `edit_decisions.json`; re-run the visual/audio review after every final render. Do not copy the existing script's factual claims to another project without checking their sources.
