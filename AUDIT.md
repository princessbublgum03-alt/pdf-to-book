# PDF to Book — technical audit and redesign plan

Branch: `redesign/gothic-wonderland-audit`

## Scope inspected
- `index.html`: extraction, OCR, geometric heuristics, Markdown rendering and DOCX export.
- `server.js` and `scripts/build.mjs`: local serving and GitHub Pages build.
- `server.test.mjs` and `build.test.mjs`: existing automated coverage.

## Confirmed risks in current implementation

1. **Mixed-page OCR ordering:** OCR output is appended after the text-layer Markdown. A page containing both selectable text and rasterized text can therefore have a broken reading sequence. OCR should emit positioned word/line boxes and be merged with PDF text by geometry.
2. **Resource cleanup is not exception-safe:** `ocrWorker.terminate()` and `pdf.destroy()` are reached only on the success path. Move both into `finally`, including failures during page rendering, OCR initialization, or extraction.
3. **Paragraph joining is over-broad:** the global lowercase-line join in `buildBookStructure` can merge semantically separate lines. It should respect list markers, quotes, indentation, page boundaries, language, and geometric paragraph gaps.
4. **Potential false-positive cleanup:** all standalone 1–4 digit lines are removed, even when they may be meaningful content. Repeated headers/footers should be scored across pages and exposed as reversible cleanup suggestions.
5. **Table extraction is heuristic:** borderless tables rely on text-item gaps and ruled tables on vector paths. Multi-line cells, merged cells, rotated tables, and irregular grids need confidence scoring and preservation of the raw source.
6. **Heading / TOC heuristics are language-biased:** lowercase Latin headings are excluded from the TOC. Heading inference should use typography, numbering, context, and multilingual rules rather than initial-letter case.
7. **DOCX export is lossy:** links are styled as text rather than emitted as actual hyperlinks; Markdown parsing supports only a subset of constructs. Export needs explicit fidelity tests.
8. **Test coverage does not validate conversion quality:** current tests cover server/build behavior and a few implementation-string invariants, not representative PDFs or expected extracted Markdown.

## Design direction
Gothic Wonderland: dark charcoal and plum surfaces, oxblood accents, aged-paper typography, muted brass borders, cold blue-grey secondary accents. Keep controls legible, mobile-first, accessible, and restrained; avoid heavy textures or animation that slow document processing.

## Next engineering phases
- Add deterministic text fixtures and PDF fixtures for single/multi-column pages, mixed OCR pages, repeated headers, page numbers, tables, RTL text, and multilingual headings.
- Separate extraction into testable modules: page classification, geometry normalization, reading order, table detection, cleanup, structure inference, Markdown rendering, DOCX serialization.
- Introduce confidence scores and a non-destructive cleanup report. Never silently discard uncertain content.
- Put OCR and PDF lifecycle management behind `try/finally`; add cancellation and per-file isolation.
- Compare output quality using golden fixtures and report precision/recall for tables, headings, and reading order.
