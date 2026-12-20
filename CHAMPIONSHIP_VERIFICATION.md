# Championship Edition verification | 20 December 2026

- Original accepted SHA: `212e569cb942859a37f6911f3ebf3b04381d3f3c`.
- Matched private application checkpoint on BoggersThePC: `82b81c31351b774a6a131f9d06bd754d016034e8`.
- Official engine file is unchanged. Dependency-free browser runtime. The separate packaging/testing tools are not app dependencies.
- Cloud Node v24.24.0 and PC Node v18.19.1: 39/39 tests each. Standalone builds match SHA-256 `008a4a422eccac1401d6aed9f64938007dcc7173b2a7ca091758cd654273a108`.
- Independent Chromium checks: split and standalone, at 1365/390/320 including touch emulation and expanded Discovery. All six cleared responsive widths, no uncaught errors and no HTTP requests, A/B and exact live Splay, add/edit/remove, nudge, valid/invalid file import and deterministic state roundtrip, repeated navigation, non-clipping WAV and current UI rhythm decode. The one-click listening path additionally passed 6 offline Chromium cases at touch widths 320/390 and desktop 1440 across split and standalone. Checks cover 30/13 ticks, native playback, A/B labels, byte-identical downloads, stop, hidden-tab cleanup and unchanged saved live state. Physical Safari and listening preference were not assessed.
- Research: all original 480 proposed cases and held-out progression windows recorded. The independently implemented numerical check covers 42 trajectories; agreement is empirical, not formal certification. See research/phase-gallery/GENESIS.md.
- The flagship MP4 decoded completely with nonclipping stereo, 34 seconds. Replay JSON includes fixed engine and synth hashes. It is a reproducible demonstration; the corresponding WAV proofs concern unencoded audio.
- The desktop PC has the local **application** checkpoint. The private review packet also has source, evidence logs, original baseline provenance and presentation files. Public GitHub and submitted form were not changed.
