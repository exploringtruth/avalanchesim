# Avalanche Simulator

**[▶ Play Avalanche Simulator](https://exploringtruth.github.io/avalanchesim/)**

A side-view browser game about skiing through avalanche terrain in a fictional ski area. Your route, gear, and decisions shape the run, from the first trail junction to the rescue.

## Inspiration

In a survey of 4,792 backcountry skiers and snowboarders in the U.S. and Canada, **24% of newcomers** reported having no formal avalanche training, compared with **14% of more experienced respondents**. Newcomers also reported less confidence assessing avalanche terrain. [Valle et al. (2022)](https://journals.sagepub.com/doi/10.1016/j.wem.2022.08.005)

In a field survey in southwest Montana, **one in three** lift-accessed backcountry users hadn't checked the local avalanche forecast. [Fitzgerald et al. (2016), Figure 5](https://arc.lib.montana.edu/snow-science/objects/ISSW16_P3.29.pdf#page=4)

Avalanche Simulator lets you play through the decisions before a slide and the seconds after it starts. The highest score comes from staying on the open trail. If you enter the chute, replaying the run shows how your choices, gear, and whether anyone sees you get caught can change the outcome and the time it takes patrol to find you.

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
