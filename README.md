# rimehold-sounding

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/ansunchiang/rimehold-sounding/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/ansunchiang/rimehold-sounding/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Rimehold Sounding is a polar survey flight game in which you pilot the ski-equipped Fulmar FS-4 across a blue-twilight glacier plateau. Complete atmospheric sounding, ice reconnaissance, a radiosonde drop and an ice-runway return while managing the aircraft's energy, fuel and icing.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. The game runs from local static files.

## Controls

| Control | Action |
|---|---|
| W / S or Up / Down | Raise / lower pitch trim |
| A / D or Left / Right | Bank left / right |
| Q / E | Rudder left / right |
| Shift / Ctrl or + / − | Increase / decrease throttle |
| T | Level pitch trim |
| F | Cycle flaps 0°, 15°, 30° |
| G | Extend / retract skis |
| B | Toggle brakes |
| H | Toggle anti-ice heat |
| Space | Release a supply canister |
| C | Switch chase and cockpit camera |
| Mouse drag / scroll | Look around / adjust throttle |
| Esc / R / M | Pause / restart / mute |

## DESIGN

- **Sounding climb.** Fly the rising sampling gates to log six layers of the atmosphere.
- **Crevasse survey.** Photograph five transects at 60–185 ft above the ice.
- **Station drop.** Time a ballistic canister release using the predicted impact cue.
- **Ice-runway return.** Correct for crosswind on final, flare with skis down, and brake on the marked strip.
- **Flight model.** Lift depends on speed, angle of attack, flap setting, aircraft condition and load factor. Trim, bank, thrust, drag and wind determine the trajectory. Slow or steep turns can stall the plane.
- **Resources.** Fuel drains with engine power. Freezing mist accumulates ice, and anti-ice heat uses extra fuel. High flap speed and hard contacts damage the airframe.
- **Art and audio.** Procedural ice, jagged nunataks, runway lights, modeled station buildings, hand-built aircraft geometry, luminous cockpit dials, ski powder and synthesized engine/wind sounds share one local world.

---

<sub>Entered on [make.fun](https://make.fun/?ref=m3asd97g&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
