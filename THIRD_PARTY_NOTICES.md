# Third-party notices and fan-project disclaimer

This is an unofficial, non-commercial fan project. It is not affiliated with,
endorsed by, or sponsored by Hypergryph, Studio Montagne, or PRTS Wiki.

## Game content

- **Arknights / 明日方舟** and **卫戍协议·规程** names, covenant names, operator
  names, operator portraits, and related game content are the property of
  their respective rights holders, including Hypergryph and Studio Montagne.
- Operator data and portrait source URLs were collected from the public
  [PRTS Wiki](https://prts.wiki/) operator database for the 「规程·序列Ⅰ」
  season, fetched around 2026-12-14. The roster also includes the
  self-carried operator 「弑君者」 at the project owner's request.
- The files under `ban-simulator/avatar-source/` and the embedded avatar data
  are derived from those third-party sources. They are included only to make
  the offline simulator functional. They are **not** covered by this
  repository's MIT license.
- The 「⭐😡」 ranking icon was supplied by the project owner for this fan
  project; its original source is unknown. It is not covered by the MIT
  license either.

If you are a rights holder and would like a piece of content removed or
attributed differently, please open an issue in this repository.

## Data and rules

The simulator's game-rule interpretations and planner assumptions are
fan-made and may contain mistakes or become outdated. They are not official
game data. The tables in `卫戍协议规程_全干员盟约.json/.md/.xlsx` are
derived from the public sources above plus the requested self-carried
operator addition.

Equipment tier labels (1–6阶) were checked against the community
[StrongholdAssistant](https://github.com/LBEILC/StrongholdAssistant)
Regulation equipment table (2026-11-09). They are descriptive game data and
do not imply affiliation with that project. If the game changes a tier, the
in-game display should be treated as authoritative.

## Open-source software

- [js-lp-solver](https://github.com/JWally/jsLPSolver) — the bundled
  `ban-simulator/js-lp-solver.global.js` is distributed under the Unlicense;
  see `ban-simulator/js-lp-solver.LICENSE`.
- The promotional video source under `promo-video/` uses
  [Remotion](https://www.remotion.dev/). Remotion and its CLI are separate
  software with their own license; see the Remotion license page for the
  current terms.
- Build and test tooling uses Python and Node.js.

## No warranty

The simulator and its generated rankings are provided for entertainment and
research. They are not a guarantee of in-game results. Use at your own risk.
