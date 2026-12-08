---
name: plant-identify
description: Identify candidate plant species from a local photo with BioCLIP and optionally look up the resulting scientific names.
---

Run `node <skill-dir>/scripts/identify.mjs <absolute-photo-path>` using Node.js. The script calls the local BioCLIP CLI with the bundled common-plant species list and returns JSON with scientific name, common name, family, and model score. The first inference may download weights and taxonomic embeddings from Hugging Face.

If the CLI is missing, install `pybioclip==2.1.6` in a Python virtual environment and set BIOCLIP_BIN to the absolute path of its bioclip executable. Report model scores as candidate rankings, and ask for flower or leaf closeups if the result is uncertain. When the user wants sources, look up scientific names in GBIF. Keep the user's photo local.

Set BIOCLIP_GLOBAL=1 to use the larger TreeOfLife Plantae index when available. Tell users which candidate list was used. The global mode requires a separate taxonomy index download.