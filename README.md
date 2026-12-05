# Avalanche Simulator

A side-view decision game on a fictional patrolled ski slope. The opening animation and each playable scene share the same Canvas landscape. Players choose actions while they can move. Weighted wheels resolve burial and survival.

Run `npm start` or `python3 -m http.server 8000`, then open [localhost:8000](http://localhost:8000). There are no dependencies to install. The site runs from the root of GitHub Pages.

The burial wheel uses [Haegeli et al. (2014)](https://sfuarp.ca/publications/the-effectiveness-of-avalanche-airbags/). Survival uses the Austrian groups in [Procter et al. (2016), Table 3](https://mra.org/wp-content/uploads/2018/01/Procter-predictors-avalanche-survival-2016.pdf#page=3). Search and dig durations are modeled game inputs rather than observed resort response times. The optional airbag action depicts a run in which the airbag inflates successfully.
