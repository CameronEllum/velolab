# Repair diagrams

All SVGs in this folder are **original diagrams** created for VeloLab from facts and procedures in
the sources listed in `src/content/guides.json` and `src/content/sources.json`. They are not traced
from or copied out of manufacturer manuals or repair websites.

| File | Used by | Purpose |
|---|---|---|
| `wheel-thru-axle.svg` | `wheel-thru-axle` guide hero | Exploded axial order of dropout, rotor, hub, second dropout and thru-axle |
| `wheel-seating.svg` | `wheel-thru-axle` step 4 | Hub seating, rotor centring and pad-spacer checks |
| `disc-brake-caliper.svg` | `disc-brake-pads` guide hero | Caliper cross-section with pads, pistons, rotor and service limits |
| `pad-service-sequence.svg` | `disc-brake-pads` step 3 | Remove pin, retract pistons, fit new pads and spring |
| `chain-wear.svg` | `chain-wear` guide hero | Chain wear measurement and replacement thresholds |
| `chain-routing.svg` | `chain-wear` step 5 | Chain path through chainrings, cassette and rear-derailleur cage |

## House rules for new diagrams

- Write them as hand-authored SVGs (or generate them deterministically from script). Do not embed
  screenshots, raster images, scripts or remote resources.
- Include `<title>` and `<desc>`; the guide record separately carries `alt` and `caption` text.
- Keep the technical content verifiable: label only what the sources support, and avoid invented
  torque numbers. Use "torque to frame/fork spec" when the value is model-specific.
- Draw critical callouts with both colour and text/icons. Use the existing dark palette
  (`#0c1117` background, `#c8f24b` accent, `#7bd5ff` info, `#ffc57f` caution, `#ff8f6b` danger) and
  `viewBox="0 0 800 460"`.
- Verify legibility at mobile width (the guide has an **Enlarge** button) and check that labels do
  not overlap. `npm run validate:content` checks file presence, `<title>`, `<desc>` and
  restrictions.

If a guide has `status: "reviewed"`, its diagrams and claims have been checked against the cited
sources. When sources conflict or the exact component is unknown, leave the guide out or state the
applicability limit clearly.
