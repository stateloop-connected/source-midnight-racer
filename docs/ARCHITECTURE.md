# Architecture

`src/main.ts` attaches the App to the existing UI and canvas. Its single `GameLoop` limits catch-up work to eight simulation steps and uses 1/60-second updates. A hidden tab pauses the active race, clears pressed controls and resets the accumulator.

```mermaid
flowchart TD
    Input["Keyboard and touch"] --> App["App and fixed-step loop"]
    App --> Race["Race simulation"]
    Race --> HUD["HUD and Canvas renderer"]
    Race --> Audio["Procedural audio"]
    Race --> Reward["Result and rewards"]
    Reward --> Save["Validated local save"]
```

## Simulation

`ModeFactory.ts` resolves a mode into a typed setup. `Race.ts` applies input, advances checkpoints and laps, records stats, and emits one result per race. Physics use meters and seconds. Car lateral displacement is divided by the road half-width. `TrackGenerator.ts` produces looping segments of equal length from a stable seed, including elevations, curves, scenery and checkpoint placements. Weather can interpolate traction and view distance in a default Endless run.

Rivals and ordinary traffic share a bounded fleet. Traffic is recycled outside the active road window. A driver compares cars within a forward gap and considers adjacent lanes with front and rear clearance. Rival speeds reflect difficulty and the selected car's stock performance class reference. Defensive decisions depend on traffic and curvature. There is no position-based rubber banding or teleporting. Vehicle upgrades alter the player's physics without increasing its opponents' speed.

## Rendering and audio

Projection uses camera depth, road elevation and curve accumulation. Road bands share the same projection as the sprite positions. Hills clip distant sections, then objects draw in depth order. A background cache stores each active skyline and rival sprites are cached by paint and shape. Render time controls visual motion only. Auto quality uses viewport width and recent frame time to choose a budget. Low quality reduces view distance, particles and device pixel ratio.

The audio graph is created by a trusted menu or start action. Music uses original synthesized bass, lead and percussion patterns with bounded look-ahead scheduling. Engine, skid, wind and rain streams are reused. Transient voices stop and disconnect. Master, music, effects, engine and environment levels are independent, with a compressor on the master output.

## Profile and static delivery

`ProgressionSystem.ts` accepts a finished result, pays the base reward, applies higher medals and claims eligible achievements. `SaveManager.ts` validates schema 2 at startup and on JSON import, and migrates schema 1. Local writes are event-driven. A previous valid payload is retained as a backup where storage permits. Racing remains available with an in-memory profile if browser storage fails.

The dist generator hashes the production file list and contents. The resulting worker pre-caches a new release before taking control. Navigation tries the network first and falls back to the release shell when offline. Asset and worker paths resolve relative to the hosting subdirectory. Vite's dev server stays outside the worker registration path.
