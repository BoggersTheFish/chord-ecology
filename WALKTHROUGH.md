# Two-minute code walkthrough

1. **Engine:** A voice is an angle. The distance around the circle is an interval; one lap is 12 semitones. Each undirected link pulls both ends equally and oppositely according to their phase difference minus its preferred offset. A third harmonic adds extra candidate intervals. The RK4 step repeatedly estimates these rates and advances phases; values are wrapped to stay on the circle.
2. **What you see:** Canvas reads the same state the sound uses. A/B begins with matched positions and clocks; B reassigns the graph's weight/offset pairs, preserving the network endpoints and parameter multiset. Phase coherence measures the length of the average unit arrow. Near 1 is clustered; near 0 can be spread or balanced. It is not a beauty score.
3. **What you hear:** Phase determines pitch class. Several octave-separated partials fade across a pitch window, so the sound can cross the circle seam smoothly. The sound is synthesized, not a recording of a track.
4. **Reproducibility:** Same seed and controls reproduce the starting system and the separate offline rendering. Saved JSON captures both states and configuration; interactive gestures are not an event-history recording. WAV export captures a future run from the active state with the chosen settings.
5. **Limit:** The relationships and instrument timbre are designed. You can hear synchronization, spread, and detuning, but this is not evidence that a physical theory or musical composition emerged on its own.

Before considering an entry, open the instrument, reproduce the tests, read the source, and make sure you can explain the implementation and choices yourself. This guide is preparation, not certification.
