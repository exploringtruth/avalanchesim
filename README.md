# Avalanche Simulator

**[▶ Play Avalanche Simulator](https://exploringtruth.github.io/avalanchesim/)**

A side-view browser game about skiing through avalanche terrain in a fictional ski area. Your route, gear, and decisions shape the run, from the first trail junction to the rescue.

## How to play

1. Choose whether to wear a transmitting avalanche beacon and carry an airbag.
2. Pick an action before the countdown ends. Click an option or press its number key.
3. Watch the consequences play out. The wheels resolve burial and survival when chance takes over. Every ending gives a score out of 100.

## How the odds work

- **Burial.** The model uses observed critical-burial rates for serious avalanche involvements, grouped by whether an airbag inflated. [Haegeli et al. (2014)](https://sfuarp.ca/publications/the-effectiveness-of-avalanche-airbags/)
- **Survival.** The wheel uses outcomes from fully buried avalanche victims grouped by time under the snow and whether they had an air pocket. Search and digging times are simulated. [Procter et al. (2016), Table 3](https://mra.org/wp-content/uploads/2018/01/Procter-predictors-avalanche-survival-2016.pdf#page=3)

## Run locally

The game uses JavaScript and Canvas, with no dependencies to install. Start a local server from the repository root.

```sh
python3 -m http.server 8000
```

`npm start` runs the same command. Open [localhost:8000](http://localhost:8000).
