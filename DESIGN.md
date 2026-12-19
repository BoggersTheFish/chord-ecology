# Chord Ecology — private build design

Goal: a musical instrument that lets a musician hear how interacting pitch relationships evolve. No prewritten melodies, no claim that the model composes like a person. A controllable phase graph transforms its initial conditions into a continuously changing chord; the exact same pitch-class circle controls the sound and graph.

Chosen approach: a dependency-free HTML/Canvas/WebAudio instrument with a small, shared pure JavaScript dynamical engine. A terminal-only synthesizer would be harder to explore; a server would add setup and network dependencies without improving the underlying experiment. A second Node renderer makes output reproducible away from the browser. 

Mathematical interaction:
- One phase θ_i per voice on a circle, with pitch class p_i=12θ_i/(2π) modulo 12.
- Each undirected edge encodes coupling weight and preferred offset. Its sine torque makes relative phase evolve towards or away from that offset; a higher harmonic adds competing relationships.
- Symmetric normalization cancels equal/opposite pair torques. Natural detuning creates externally specified drift. The graph potential is a diagnostic, not an invariant when frequencies differ.
- Whole-graph rotations preserve all intervals and the pair potential. A graph shuffle control preserves the parameter multiset but changes their placement.
- Sonification uses octave-separated partials, weighted with a periodic envelope, so moving around the pitch-class circle does not abruptly jump at the octave seam. It is a designed instrument mapping, not an assertion about universal musical consonance.

Scope: responsive interactive graph, directly manipulated voice phases, preset/seed controls, sound on explicit gesture, matched control, offline WAV/JSON output, tests and source walkthrough. Non-goals: trained AI composer, claim of physical emergence, live internet service, user registration, publication.

All software written anew during the contest window; no private research code or previous Phase Organisations code reused. This private build is an optional candidate; the human entrant must review and understand the code before any submission.
