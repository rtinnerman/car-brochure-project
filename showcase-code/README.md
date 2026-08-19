# Showcase Code Notes

This folder contains selected source files from the private Car Brochure Archive application. The files are included to demonstrate implementation style, product complexity, and engineering decisions.

They are not expected to run independently in this repository because surrounding application wiring, database models, environment configuration, and private operational code have intentionally been left out.

## Highlights

- `frontend/listing-tool/` shows the main admin listing workflow UI.
- `frontend/image-processing/` shows the browser-side processing and feedback pipeline.
- `frontend/components/` shows reusable UI controls pulled out of feature code.
- `backend/image-feedback/` shows the API endpoint used to collect image-processing audit data.
- `backend/catalog-cache/` shows production-oriented API caching and cache invalidation logic.
