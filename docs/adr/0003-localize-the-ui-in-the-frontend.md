# Localize the UI in the frontend

The Rust host emits stable machine-readable error codes plus English fallback
text; the frontend owns user-facing localization through `uiText`. Host and
wire semantics therefore stay locale-independent, tests can assert on codes,
and adding a language touches only the frontend. Simplified Chinese and English
ship first.
