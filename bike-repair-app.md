# Modern Road Bike Repair Explorer — Implementation Plan

**Working title:** BikeLab (replace if the user chooses another name)  
**Target project directory:** `D:\Cameron\Projects\2026-12-26_-_Bike_repair_app`  
**Planning date:** 2026-12-26  
**Deployment target:** GitHub Pages  
**Status:** Implementation-ready plan; no application code has been created yet.

---

## 1. Instructions for the implementing agent

Read this entire plan before writing code. Implement it in vertical slices, testing each slice before moving on. Do not try to create the entire repair library before the application works.

### Non-negotiable constraints

1. Build a **static client-side application** that can be hosted on GitHub Pages.
2. Use **vanilla JavaScript, HTML, CSS, Three.js, and MiniSearch**. Use **Vite** only as the development/build tool. Do not introduce React, Vue, Angular, a backend, a database, or a state-management framework.
3. The production site must not require an API key, AI service, login, or runtime web scraping.
4. Use **GLB/glTF 2.0** for the bike and local **SVG** files for technical diagrams.
5. Do not copy or trace copyrighted repair illustrations. Create original diagrams from researched facts and cite the sources used.
6. Never invent component specifications, torque values, compatibility claims, source URLs, or repair procedures. Mark missing content as unavailable rather than filling it with plausible text.
7. Do not represent an AI-generated illustration as a technically accurate service diagram. Technical diagrams must be hand-authored or programmatically generated SVGs and checked against reliable sources.
8. Do not download a model unless its license clearly permits the intended use and redistribution. Keep attribution and license records in the repository.
9. If a realistic licensed model is not available, use a clearly labeled development placeholder and continue building the application. Do not claim that the final visual requirement is complete until a suitable realistic model is integrated.
10. Keep all runtime assets local. Do not hotlink models, diagrams, fonts, decoders, or manufacturer resources.
11. Use semantic HTML and provide a keyboard-accessible parts/issues interface equivalent to canvas interaction.
12. Run content validation, unit tests, and a production build before reporting completion.

### Scope control

- Prefer small, understandable modules over an elaborate architecture.
- Do not add features from the post-MVP backlog before the MVP acceptance criteria pass.
- Do not redesign the stack without asking the user.
- Do not fabricate a diagnosis or present possible causes as certainties.
- Do not add analytics or third-party tracking without explicit approval.

---

## 2. Product summary

Create a premium interactive repair reference for a modern road bike. The application has two equally important entry points:

1. **Explore the bike:** orbit around a realistic 3D road bike, explode its assemblies, select parts, and open repair information.
2. **Diagnose an issue:** enter symptoms in natural language, tolerate misspellings and alternate terminology, answer narrowing questions, and navigate to relevant checks and repair guides.

The application should feel like a sophisticated engineering/product-configurator tool, not a generic blog or admin dashboard. The 3D model is the visual focus.

### Initial reference bicycle

Use the following reference configuration for visual and content planning:

- Modern carbon road-frame appearance
- Aerodynamic tube profiles and dropped seatstays
- Integrated handlebar/stem with internal cable routing
- Hydraulic disc brakes and thru-axles
- Tubeless-ready road wheels
- Electronic 12-speed drivetrain
- Shimano 105 Di2 R7100-series components for the first component-specific repair content

The model and repair content must remain separate. If the available visual model does not exactly match the reference components, label it as a representative visualization and make the applicable component variant explicit in every guide. Do not imply that generic geometry is an exact Shimano service model.

---

## 3. Primary user journeys

### 3.1 Explore and repair

1. User opens the site and sees the assembled bike in a studio-lit viewport.
2. User orbits, pans, or zooms; on mobile, standard touch gestures work without blocking page controls.
3. User selects a component in the canvas or keyboard-accessible assembly tree.
4. The part highlights, the camera optionally focuses it, and the inspector opens its overview.
5. User increases the exploded-view slider or selects an assembly explosion preset.
6. User opens the **Issues** or **Repairs** tab.
7. User selects a guide and follows illustrated steps, tools, warnings, torque information where sourced, and references.

### 3.2 Search by symptom

1. User selects the global search field or presses `Ctrl+K`/`Cmd+K`.
2. User enters a phrase such as `brakes squeeling`, `gears jumping`, or `clicking when pedaling`.
3. Search tolerates spelling differences and maps common synonyms.
4. Results are grouped into **Issues**, **Parts**, and **Repair guides**, with issues prioritized for symptom queries.
5. Selecting an issue opens a diagnostic panel containing safety notices, simple narrowing questions, possible causes, and checks.
6. Selecting a cause highlights the related 3D component and offers the relevant repair/inspection guide.

### 3.3 Browse without using 3D

1. User navigates the assembly tree or repair library using keyboard, mouse, or touch.
2. All part details and guides remain usable if WebGL is unavailable or the model fails to load.

---

## 4. MVP feature set

The MVP is complete only when all of the following work:

- Responsive premium application shell
- Large Three.js model viewport
- Local GLB loading with loading, error, and WebGL-unavailable states
- Orbit, pan, zoom, reset, and camera focus
- Named selectable parts and logical assemblies
- Hover and selection highlighting where supported
- Continuous exploded-view slider plus assembled/exploded buttons
- Part isolation and restoration
- Part overview, specifications, related issues, and related guides
- Global fuzzy search across issues, parts, and guides
- Synonym handling and typo tolerance
- At least one complete guided-diagnosis flow
- At least three fully researched vertical-slice repair guides with original local SVG diagrams and real citations
- Clearly labeled unavailable states for parts that do not yet have guides
- Responsive mobile bottom-sheet inspector
- Keyboard-accessible alternative to 3D selection
- Reduced-motion support
- Content validation and automated tests
- Static production build deployable to a GitHub Pages project subpath

The realistic model itself is an external asset dependency. A placeholder may unblock development but does not satisfy the final visual acceptance criterion.

---

## 5. Technical architecture

### Required stack

- **HTML5** for semantic structure and dialogs
- **CSS** with custom properties for the design system
- **Vanilla JavaScript ES modules**
- **Vite** for local development and static production output
- **Three.js** for WebGL rendering, GLTF loading, camera controls, and raycasting
- **MiniSearch** for local fuzzy search
- **Original SVG** for repair diagrams
- **Vitest** for unit tests
- **Playwright** for browser tests
- **Ajv** or an equivalent small validator for build-time JSON content validation

Use current stable package versions at implementation time and commit `package-lock.json`. Use an active Node.js LTS version and record it in `.nvmrc` or `.node-version`.

### Why Vite is acceptable for a static site

Vite does not add a runtime backend or application framework. `vite build` produces plain static files in `dist/`, which GitHub Pages can serve. The result remains a static HTML/CSS/JavaScript application.

### Runtime behavior

- Load a small content bundle at startup.
- Build the MiniSearch index in the browser.
- Load the GLB from a local public asset path.
- Never fetch repair information from external sites at runtime.
- Keep citations as ordinary external links that users can choose to open.
- No service worker in the MVP; offline caching can be considered later.

### Suggested scripts

Provide equivalent scripts in `package.json`:

- `dev` — start Vite
- `build` — validate content and create the production build
- `preview` — preview the production build
- `validate:content` — validate JSON, references, and local asset paths
- `test:unit` — run Vitest tests
- `test:e2e` — run Playwright tests
- `check` — content validation, unit tests, and production build

Do not tell users to open `index.html` through `file://`; ES modules and model loading require a local HTTP server.

---

## 6. Proposed repository structure

```text
D:\Cameron\Projects\2026-12-26_-_Bike_repair_app\
├── .github\
│   └── workflows\
│       └── deploy.yml
├── public\
│   ├── .nojekyll
│   └── assets\
│       ├── models\
│       │   ├── road-bike.glb
│       │   ├── README.md
│       │   └── decoders\              # Only if required by compression
│       └── diagrams\
│           ├── README.md
│           └── <guide-id>\
│               └── <step-or-overview>.svg
├── src\
│   ├── main.js
│   ├── content\
│   │   ├── parts.json
│   │   ├── model-map.json
│   │   ├── issues.json
│   │   ├── guides.json
│   │   └── schemas\
│   │       ├── parts.schema.json
│   │       ├── model-map.schema.json
│   │       ├── issues.schema.json
│   │       └── guides.schema.json
│   ├── data\
│   │   ├── loadContent.js
│   │   └── contentRepository.js
│   ├── scene\
│   │   ├── createScene.js
│   │   ├── loadBike.js
│   │   ├── bikeRegistry.js
│   │   ├── selection.js
│   │   ├── explodedView.js
│   │   ├── cameraController.js
│   │   ├── labels.js
│   │   ├── isolate.js
│   │   └── placeholderBike.js
│   ├── search\
│   │   ├── createSearchIndex.js
│   │   ├── synonyms.js
│   │   └── diagnostics.js
│   ├── state\
│   │   └── store.js
│   ├── ui\
│   │   ├── appShell.js
│   │   ├── assemblyTree.js
│   │   ├── inspector.js
│   │   ├── searchDialog.js
│   │   ├── diagnosisPanel.js
│   │   ├── guideView.js
│   │   └── notifications.js
│   ├── styles\
│   │   ├── tokens.css
│   │   ├── base.css
│   │   ├── layout.css
│   │   ├── components.css
│   │   └── responsive.css
│   └── utils\
│       ├── assetUrl.js
│       ├── dom.js
│       └── motion.js
├── scripts\
│   ├── validate-content.mjs
│   └── check-diagrams.mjs
├── tests\
│   ├── unit\
│   └── e2e\
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
├── .gitignore
└── README.md
```

This is a guide, not a demand to create dozens of nearly empty files. Combine tiny modules when that improves clarity, but preserve the separation between scene, UI, content, and search.

---

## 7. State management

Use a small observable store implemented with `EventTarget` or a simple subscribe function. Do not add Redux or another library.

Recommended state:

```js
{
  activeView: 'explore',       // explore | diagnose | library
  selectedPartId: null,
  hoveredPartId: null,
  explodeAmount: 0,            // 0 through 1
  isolatedPartId: null,
  activeIssueId: null,
  activeGuideId: null,
  diagnosisAnswers: {},
  searchQuery: '',
  searchFilters: { kind: 'all', assembly: 'all' },
  labelsEnabled: false,
  mobileInspectorOpen: false,
  reducedMotion: false
}
```

Rules:

- There is only one authoritative selected part.
- Selecting a part from search, the tree, or the canvas updates the same state.
- Changing the explosion slider must not alter selection.
- Selecting a new part while isolation is active should either update isolation to that part or explicitly exit isolation; choose one behavior and test it.
- Reset view resets the camera, not the user's selected guide or search query.
- Reduced motion disables nonessential camera and panel animation.

---

## 8. Content architecture

Keep content independent from 3D node names. The model map connects node names to stable part IDs. This allows a replacement model without rewriting the repair library.

### 8.1 Part record

Each part record should contain fields equivalent to:

```json
{
  "id": "rear-derailleur",
  "name": "Rear derailleur",
  "assembly": "drivetrain",
  "summary": "Short factual overview.",
  "searchTerms": ["mech", "rear shifting"],
  "specifications": [
    { "label": "Reference component", "value": "Explicitly researched variant" }
  ],
  "contentStatus": "available",
  "sourceIds": []
}
```

Required rules:

- `id` is lowercase kebab-case and stable.
- `assembly` is one of `frame`, `cockpit`, `drivetrain`, `brakes`, `wheels`, `seatpost`, or another explicitly documented assembly.
- Specifications must be applicable to the identified variant; do not attach model-specific values to a generic part.
- Do not add empty guide entries merely to make the UI look complete.

Suggested selectable assemblies/parts:

- Frame and fork
- Handlebar, stem, headset, and spacers
- Shifters/brake levers
- Front and rear brake calipers
- Front and rear rotors
- Front and rear wheels
- Tires, tubes/valves where separately represented
- Cassette and chain
- Crankset, chainrings, pedals, and bottom bracket
- Front and rear derailleurs
- Battery and electronic wiring where visually available
- Seatpost and saddle

Not every bolt must be selectable in the MVP. Internal pieces can be added when the model and repair content support them.

### 8.2 Model map

```json
{
  "coordinateSystem": {
    "units": "meters",
    "up": "+Y",
    "front": "+Z",
    "driveSide": "+X",
    "origin": "bottom-bracket-center"
  },
  "nodes": [
    {
      "nodeName": "Rear_Derailleur",
      "partId": "rear-derailleur",
      "explodeDirection": [1, 0, 0],
      "explodeDistance": 0.18
    }
  ]
}
```

Validation must detect:

- Duplicate part IDs and duplicate explosion-owner node names
- Missing model nodes
- Model nodes mapped to unknown part IDs
- Missing mappings for intended selectable parts
- Invalid vectors, non-finite numbers, and unreasonable distances
- Nested explosion owners that would cause unintended double movement

### 8.3 Issue record

An issue should support fields equivalent to:

```json
{
  "id": "issue-example",
  "title": "Human-readable symptom",
  "summary": "Neutral description, not a definitive diagnosis.",
  "symptoms": ["observable symptom"],
  "aliases": ["alternate wording"],
  "keywords": ["additional search term"],
  "partIds": ["related-part"],
  "conditions": ["while braking"],
  "warnings": [
    { "severity": "caution", "text": "Verified safety information." }
  ],
  "questions": [
    {
      "id": "when",
      "prompt": "When does it occur?",
      "options": [
        { "value": "option-a", "label": "Condition A", "causeIds": ["cause-a"] },
        { "value": "option-b", "label": "Condition B", "causeIds": ["cause-b"] }
      ]
    }
  ],
  "causes": [
    {
      "id": "cause-a",
      "title": "Possible cause",
      "partId": "related-part",
      "check": "Safe, specific inspection step.",
      "guideId": "optional-related-guide",
      "sortOrder": 1
    }
  ],
  "sources": [],
  "contentStatus": "reviewed"
}
```

Do not assign numerical failure probabilities without evidence. Order causes by safe, simple checks and documented relevance rather than fabricated percentages.

### 8.4 Guide record

A guide should support:

- Stable ID and title
- Part ID
- Exact applicability/model variants
- Summary
- Difficulty and estimated time, labeled as estimates
- Required tools and consumables
- Prerequisites
- Ordered steps
- One or more original diagrams with meaningful alternative text
- Step-level warnings and structured torque values where applicable
- Sources and actual access dates
- Content status and last-reviewed date

Torque representation should allow a single value or range and unit. Always associate it with the relevant source/applicability. If the manufacturer documentation differs by model, do not display a universal value.

### 8.5 Content statuses

Use:

- `draft` — visible only in development by default
- `reviewed` — researched and checked, visible in production
- `stale` — needs review; show an explicit notice
- `unavailable` — render an honest empty state

The production UI should not present placeholder text as a finished guide.

---

## 9. Model acquisition and preparation

### 9.1 Asset gate

Before final visual acceptance, obtain one of:

1. A model supplied by the user with permission to use it
2. A downloadable model with a clearly documented license permitting web redistribution and modification
3. A commissioned/original model created outside this plan

Do not assume that “free to download” means redistribution is allowed.

Record in `public/assets/models/README.md`:

- Original asset name and author
- Source URL
- License name and license URL
- Download/access date
- Modifications made
- Required attribution text
- Compression and export notes

If the license requires attribution, display it in an About/Credits dialog as well as the repository.

### 9.2 Placeholder

Until the real asset is available:

- Create a development bike from simple Three.js primitives.
- Include separate named groups for major assemblies.
- Use the same registry and model-map interfaces as the real model.
- Display a visible `Development model` badge.
- Do not spend time making the placeholder photorealistic.

### 9.3 Normalized model conventions

Prepare the GLB so that:

- Units are meters and scale is realistic.
- `+Y` is up, `+Z` is toward the front wheel, and `+X` is the drive side.
- Origin is at bottom-bracket center where practical.
- Wheels, steering, drivetrain, brakes, cockpit, and seatpost have logical groups.
- Every selectable component has a stable unique node name.
- Explosion owners do not unintentionally contain other explosion owners.
- Geometry pivots make sense and assembled transforms are known.
- Hidden duplicate meshes, unused materials, cameras, lights, and animation tracks are removed.
- Logos are not added unless their use is permitted.

### 9.4 Optimization

Targets are guidelines, not permission to damage important geometry:

- Aim for a compressed GLB under roughly 15–20 MB.
- Never approach GitHub's per-file hard limit; keep assets comfortably below it.
- Use Draco or Meshopt only if it materially improves transfer size.
- If using a decoder, ship the matching decoder locally and document its version.
- Use KTX2/Basis textures for texture-heavy models where worthwhile.
- Cap unnecessarily large textures; 2K is usually sufficient for this application.
- Test the actual deployed model load, not only localhost.

Do not use Git LFS for runtime model assets without verifying that GitHub Pages serves the actual binary rather than a pointer file.

---

## 10. Three.js scene implementation

### 10.1 Renderer and studio

Use a conventional WebGL renderer for broad compatibility; do not make WebGPU a requirement.

Recommended setup:

- Antialiasing enabled where practical
- Device pixel ratio capped around 1.5–1.75 for performance
- sRGB output and filmic tone mapping
- Neutral dark background and subtle ground/contact treatment
- Soft key, fill, and rim lighting
- A local procedural environment such as Three.js `RoomEnvironment`; no remote HDR dependency
- `OrbitControls` with damping and sensible minimum/maximum distances
- `ResizeObserver` for viewport resizing
- Cleanup/disposal for geometries, materials, textures, controls, and listeners when rebuilding the scene

Show a loading indicator with real loader progress when available. Provide a readable error and retain the parts/library UI if the model fails.

### 10.2 Part registry

After loading:

1. Resolve each mapped node with `getObjectByName` or a traversal.
2. Store the part ID and explosion owner in `userData`.
3. Associate descendant meshes with their selectable owner.
4. Preserve each owner's original local position, quaternion, scale, and visibility.
5. Report missing and duplicate mappings clearly during development.
6. Ensure a mesh click never resolves to an unrelated ancestor.

### 10.3 Selection and raycasting

- Use pointer events and `Raycaster`.
- Distinguish a click from an orbit drag using pointer-down/up movement and time thresholds.
- Ignore invisible, unmapped, and helper objects.
- On hover, highlight only on devices with hover capability.
- On selection, update the store and inspector.
- Selection must also work through the assembly tree without using the canvas.

For highlighting, use a reliable method that does not permanently mutate shared materials. A selected-only `OutlinePass` is acceptable if performance is acceptable; otherwise use carefully restored per-part material highlighting. Test parts that share materials.

### 10.4 Exploded view

For each explosion owner:

```text
current position = original local position
                 + normalized explode direction
                 × explode distance
                 × slider amount
```

Requirements:

- Never add a new offset to the already-offset position each frame; always calculate from the original transform.
- Slider range is 0–1 and assembled state restores the exact original position.
- Provide assembled and fully exploded buttons.
- Use local-space directions consistent with the normalized model.
- Keep child components attached to their intended parent unless explicitly mapped otherwise.
- Optionally provide presets such as `Drivetrain`, `Cockpit`, and `Wheel system` after the global explosion works.
- Animate slider button changes over roughly 200–300 ms unless reduced motion is enabled.

### 10.5 Isolation

- Isolation hides unrelated assemblies without making the selected part invisible through a hidden ancestor.
- Store original visibility and restore it exactly when leaving isolation.
- Explosion, selection, and isolation must not corrupt one another's original transforms.
- Provide a clearly labeled `Show all` control.

### 10.6 Camera focus and labels

- Compute a world-space bounding box/sphere for the selected part.
- Move the orbit target to its center and choose a distance based on its size.
- Keep a stable home camera transform for reset.
- Do not force a camera move on every hover.
- HTML labels may show hover/selection; show all labels only when useful, such as at higher explosion levels, to avoid clutter.
- Hide labels for parts behind the camera or outside the viewport.

---

## 11. Search and guided diagnosis

### 11.1 Search index

Create one MiniSearch index containing documents for issues, parts, and guides. Suggested indexed fields:

- `title`
- `symptoms`
- `aliases`
- `keywords`
- `partNames`
- `guideTitles`

Store fields needed to render results without another lookup: `id`, `kind`, `title`, `summary`, `partIds`, and `assembly`.

Suggested behavior:

- Normalize case, repeated whitespace, and punctuation.
- Weight titles and symptoms above general keywords.
- Enable prefix matching and modest fuzzy matching.
- Try a restrictive query first; if it produces no results, retry with a broader combination rather than showing an immediate dead end.
- Group results by kind and provide keyboard arrow navigation.
- Debounce only if profiling shows it is needed; the local dataset should be fast.
- Render all query/result text with safe DOM APIs, not untrusted `innerHTML`.

### 11.2 Synonyms

Maintain a reviewed synonym map, for example:

- `skipping`, `jumping`, `ghost shifting`
- `squeal`, `squealing`, `screeching`, `noisy brakes`
- `play`, `looseness`, `wobble`
- `mech`, `derailleur`

Synonyms supplement typo tolerance; do not rely on fuzzy matching to understand every phrase. Tests should include at least one misspelling such as `squeeling` and one domain alias such as `rear mech`.

### 11.3 Diagnosis behavior

The UI must say **Possible causes and checks**, not `We found the problem`.

Flow:

1. Show issue summary and any ride-safety warning first.
2. Show one narrowing question at a time.
3. Filter possible causes using explicit rule data from the issue record.
4. Preserve a visible answer breadcrumb and allow Back/Restart.
5. Rank remaining checks by the authored `sortOrder`.
6. Each check links to a part and, where available, a guide.
7. Selecting `View on bike` focuses/highlights the part and optionally isolates it.
8. If no cause matches, say so and offer library/search recovery rather than generating an answer.

Include clear warnings for brake, fork, steerer, structural carbon, and other safety-critical issues where supported by sources. A general disclaimer should state that the tool aids inspection and does not replace a qualified mechanic.

---

## 12. Repair research and original diagram workflow

Add content incrementally after the vertical slice works.

### 12.1 Source priority

1. Exact component manufacturer's current service instructions and technical documentation
2. Frame/fork/wheel manufacturer's manuals
3. Established repair education sources such as Park Tool
4. Community sources only as leads, not as the sole authority for safety-critical values

For every guide:

- Identify the exact component variant and document applicability.
- Record real source titles, publishers, URLs, and actual access dates.
- Cross-check important steps and safety-critical specifications.
- If sources conflict, explain the applicability difference or omit the disputed instruction pending review.
- Do not copy a source's illustrations, page layout, or extensive prose.

### 12.2 Diagram creation

Prefer deterministic SVG creation with labeled shapes, arrows, section views, and callouts. Diagrams should communicate geometry and sequence rather than imitate a manufacturer's artwork.

Each SVG should:

- Have a useful filename and guide association
- Include `<title>` and `<desc>`
- Use a consistent stroke, arrow, label, warning, and torque-callout style
- Be readable in both dark and light surrounding UI, or use a dedicated neutral diagram canvas
- Have meaningful alternative text in the guide record
- Avoid raster screenshots and embedded copyrighted images
- Contain no scripts or remote resources

Load trusted local SVGs with `<img>` in the MVP. Do not inject arbitrary SVG markup into the DOM.

### 12.3 Initial content vertical slice

After research, create at least three complete guides that exercise different UI needs. Suitable candidates include:

- Wheel removal/installation for the represented thru-axle system
- Hydraulic disc brake pad inspection/replacement for the exact reference caliper
- Chain inspection/replacement or electronic rear-derailleur adjustment for the exact reference drivetrain

These are candidates, not permission to invent instructions. Replace a candidate if authoritative documentation or an accurate diagram cannot be obtained. Include at least one complete symptom-to-cause-to-guide flow.

### 12.4 Content expansion

Expand one component family at a time:

1. Cockpit and headset
2. Hydraulic brakes
3. Wheels, tires, and axles
4. Chain, cassette, and crankset
5. Electronic derailleurs and battery
6. Frame, fork, seatpost, and safety inspections

Each new guide must pass the same validation, citation, accessibility, and review requirements as the first guides.

---

## 13. Visual and interaction design

### 13.1 Design direction

Use a restrained dark studio theme:

- Near-black/navy application background
- Graphite raised surfaces with subtle borders
- Off-white primary text and accessible muted text
- One vivid cycling-inspired accent, such as lime, used for selection and primary actions
- No excessive gradients, glass effects, glows, or animation
- Tabular/monospace numerals for torque values and measurements
- System font stack initially; self-host a licensed font later only if it improves the design

Define all colors, spacing, radii, shadows, and motion timings as CSS custom properties. Meet WCAG AA contrast for text and essential controls.

### 13.2 Desktop layout

- Header: product name, `Explore`, `Diagnose`, `Library`, search trigger, About/Credits
- Left rail: collapsible assembly tree and view options
- Center: model viewport, loading state, labels, viewport toolbar
- Right inspector: selected part/issue/guide content
- Suggested grid: approximately 240–260 px / flexible viewport / 340–380 px
- At narrower desktop widths, collapse the left rail before shrinking the viewport excessively

Inspector tabs:

- `Overview`
- `Issues`
- `Repairs`
- `Specs`

Viewport controls:

- Assemble
- Explode slider
- Isolate/Show all
- Labels
- Reset camera
- Optional fullscreen

### 13.3 Search dialog

- Prominent placeholder: `Describe a symptom or find a part…`
- Open via header and `Ctrl+K`/`Cmd+K`
- Use an accessible dialog with focus trapping and Escape to close
- Support arrow keys, Enter, and screen-reader result announcements
- Include useful initial suggestions when the query is empty

### 13.4 Guide view

- Clear title, applicability, difficulty/time estimate, and review status
- Safety warnings before relevant steps
- Tools and prerequisites before instructions
- Large numbered steps with diagrams
- Sticky or easily accessible previous/next navigation
- Source links at the guide level and near specific specifications where useful
- `View part on bike` action

### 13.5 Mobile behavior

At approximately 760 px and below:

- Model occupies the primary upper region
- Inspector becomes a bottom sheet with collapsed, half, and expanded states where practical
- Assembly tree becomes a drawer
- Search remains full-screen and keyboard friendly
- Controls have touch targets of at least about 44×44 CSS pixels
- Avoid hover-only information
- Prevent canvas gestures from making the page or sheet unusable

---

## 14. Accessibility and resilience

Required:

- Semantic landmarks, headings, buttons, lists, tabs, and dialogs
- Visible focus indicators
- Full keyboard operation for non-3D navigation
- Assembly tree provides equivalent part selection
- Search and guide content remain usable without WebGL
- `prefers-reduced-motion` disables nonessential animation
- Images and diagrams have meaningful alt text
- Canvas has a concise accessible description but is not the only navigation method
- State changes such as selected part and search result count are announced without excessive live-region noise
- Color is not the sole indicator of selection, severity, or completion

Handle:

- WebGL unavailable
- Model load failure
- Corrupt/missing content
- Missing diagram
- Empty search results
- No matching diagnosis
- Very small viewport
- WebGL context loss with a recovery message

---

## 15. Performance and security

### Performance targets

- Smooth interaction on a normal desktop and usable interaction on a mid-range phone
- Cap pixel ratio and avoid unnecessary continuous rendering when nothing moves if practical
- Avoid layout thrashing when projecting HTML labels
- Lazy-load noncritical diagrams below the fold
- Compress the model and avoid oversized textures
- Keep initial UI usable while the model loads
- Profile before adding postprocessing or additional visual effects

### Security/privacy

- No secrets in client-side code
- No API keys, analytics, or hidden third-party calls
- Use `textContent`/DOM creation for user query text
- External citation links should use safe `noopener`/`noreferrer` behavior when opening a new tab
- Keep all diagrams and models local and trusted
- Do not add user accounts or collect diagnostic answers in the MVP

---

## 16. Testing plan

### 16.1 Content validation tests

Fail the build for:

- Invalid JSON/schema
- Duplicate IDs
- Unknown part, issue, guide, or cause references
- Missing local diagram files
- Missing required source/applicability fields on reviewed component-specific guides
- Invalid model-map vectors or distances
- Production content left in a state that should not be published

Print actionable messages containing the filename and record ID.

### 16.2 Unit tests

At minimum test:

- Search finds expected issues by title and symptom
- Search handles `squeeling` and `rear mech`
- Empty/short queries behave predictably
- Result grouping and filtering work
- Diagnostic answers filter causes and Back/Restart works
- Explosion at 0 restores exact original positions
- Explosion at 1 produces the expected offset
- Repeated slider changes do not accumulate drift
- Isolation restores original visibility
- Store selection is consistent regardless of entry point
- Asset URLs work under a non-root base path

Use test fixtures for algorithm tests; do not insert fake repair claims into production content just to make tests pass.

### 16.3 Browser tests

At minimum test:

- Application renders without console errors
- Part can be selected through the assembly tree
- Inspector tabs and guide navigation work
- Search opens with keyboard shortcut and returns results
- Issue-to-part-to-guide journey works
- Mobile layout opens inspector/drawer and remains usable
- Model error state leaves library/search usable
- Production build works when served from `/repository-name/`

Where reliable, add a canvas pointer-selection test, but do not make pixel-perfect screenshots the only test of 3D correctness.

### 16.4 Manual checks

- Real model orientation, scale, materials, and part mappings
- Exploded parts do not intersect egregiously at default presets
- Selected part remains visible during isolation/focus
- Mouse orbit is not misinterpreted as a click
- Touch orbit and bottom-sheet scrolling do not conflict
- Technical diagrams are readable at mobile size
- Instructions and torque values match cited documentation
- Attribution and safety notices are visible

---

## 17. GitHub Pages deployment

### 17.1 Vite configuration

The site must work at both a user/organization root and a project URL such as:

```text
https://USERNAME.github.io/REPOSITORY/
```

Because the MVP has one page and no client-side router, a relative Vite base such as `./` is acceptable. Centralize public asset URL creation and test it in the production build. Do not hardcode root-only paths such as `/assets/models/road-bike.glb` without accounting for the Pages base.

### 17.2 Workflow

Create `.github/workflows/deploy.yml` using current official GitHub Actions for checkout, Node setup, Pages configuration, artifact upload, and deployment.

The workflow should:

1. Trigger on pushes to `main` and manual dispatch.
2. Use the repository lockfile and `npm ci`.
3. Validate content and run unit tests.
4. Build the static site into `dist/`.
5. Upload `dist/` as the Pages artifact.
6. Deploy with the official Pages deployment action.
7. Use least-privilege permissions: read contents, write Pages, and use the required ID token.
8. Use Pages concurrency so deployments do not race.

In repository settings, set Pages source to **GitHub Actions** if required.

### 17.3 Deployment verification

After deployment:

- Open the real Pages URL, not only localhost.
- Check the browser console and network panel.
- Verify GLB, decoder, JSON-derived content, and SVG paths.
- Verify a hard refresh and project-subpath loading.
- Check a mobile device or device emulator.
- Confirm the deployed commit matches the intended revision.

A custom domain can be added later without changing the application architecture.

---

## 18. Ordered implementation phases

Complete each phase and its exit gate before moving on.

### Phase 0 — Bootstrap and asset check

- Initialize the npm/Vite vanilla JavaScript project.
- Install only required dependencies.
- Add scripts, base styles, `.gitignore`, README, and content directories.
- Check whether the user has supplied a licensed model.
- If not, plan the primitive placeholder and clearly record the model dependency.

**Exit gate:** development server starts, production build works, and the model-license status is known.

### Phase 1 — Responsive application shell

- Implement header, navigation, assembly rail, viewport region, inspector, search dialog, and mobile bottom sheet.
- Add design tokens and accessible focus states.
- Use clearly labeled skeleton/empty states, not fake repair content.

**Exit gate:** desktop and mobile layouts are usable with keyboard and touch; no 3D is required yet.

### Phase 2 — Scene vertical slice with placeholder

- Implement renderer, lighting, orbit controls, resize handling, and cleanup.
- Build named placeholder assemblies.
- Implement registry, selection, tree synchronization, explosion, isolation, focus, and reset.

**Exit gate:** a part selected in either tree or canvas can be highlighted, exploded, isolated, and restored without transform drift.

### Phase 3 — Real model integration

- Add the licensed GLB and attribution.
- Normalize scale/orientation and create `model-map.json`.
- Add mapping diagnostics and optimize transfer/render cost.
- Retain the placeholder only as a development fallback if useful.

**Exit gate:** real model loads from local assets, intended parts map correctly, and no unknown-license asset is present. Do not mark this phase complete with only the placeholder.

### Phase 4 — Content repository and repair vertical slice

- Define content schemas and validation.
- Add real researched part records and three complete guides.
- Create original SVG diagrams and meaningful alt text.
- Implement overview, issues, repairs, specs, and guide navigation.

**Exit gate:** a user can select a part and complete a sourced guide journey; missing content is honestly labeled.

### Phase 5 — Search and guided diagnosis

- Build unified MiniSearch index and synonym handling.
- Add accessible result grouping and keyboard navigation.
- Implement issue details, narrowing questions, possible causes, and links back to 3D/guides.
- Add at least one complete sourced symptom flow.

**Exit gate:** typo/synonym tests pass and search-to-diagnosis-to-part-to-guide works end to end.

### Phase 6 — Quality hardening

- Complete unit and browser tests.
- Add WebGL/model failure behavior and reduced motion.
- Audit accessibility, mobile gestures, performance, sources, and asset licenses.
- Remove placeholder copy, dead buttons, debug logging, and unused dependencies.

**Exit gate:** all automated checks and manual acceptance checks pass, with any limitations documented.

### Phase 7 — GitHub Pages release

- Add and test the deployment workflow.
- Deploy the production build.
- Verify subpath assets and real-device behavior.
- Document local development, content editing, model attribution, testing, and deployment in README.

**Exit gate:** public GitHub Pages URL works without console/network errors and the repository can reproduce the deployment.

### Phase 8 — Ongoing content growth

- Add guides one component family at a time.
- Add symptoms and diagnostic rules alongside each guide.
- Keep source dates and review status current.
- Re-run validation/tests for every content addition.

---

## 19. Final acceptance checklist

### Visual/UX

- [ ] Premium dark studio interface, not a generic template
- [ ] Realistic modern road bike asset integrated and licensed
- [ ] Model remains the visual focus on desktop and mobile
- [ ] Controls and transitions are restrained, clear, and responsive
- [ ] No lorem ipsum, fake specifications, or nonfunctional controls

### 3D

- [ ] Orbit/pan/zoom/reset work
- [ ] Major parts are selectable by canvas and assembly tree
- [ ] Selection/hover feedback is reliable
- [ ] Explosion is smooth and exactly reversible
- [ ] Isolation and Show all restore visibility correctly
- [ ] Camera focus handles small and large parts
- [ ] Model failure does not break the rest of the application

### Search/diagnosis

- [ ] Fuzzy search and reviewed synonyms work
- [ ] Issues, parts, and guides are searchable
- [ ] Guided questions narrow explicit possible causes
- [ ] Results do not claim certainty or invented probabilities
- [ ] Safety warnings and sources are visible where appropriate

### Repair content

- [ ] At least three complete reviewed guides
- [ ] Exact applicability is stated
- [ ] Original local SVG diagrams are readable and accessible
- [ ] Real citations and access dates are included
- [ ] Torque/specification claims are sourced and variant-specific
- [ ] No copied diagrams or unsupported instructions

### Engineering/release

- [ ] Content validation passes
- [ ] Unit tests pass
- [ ] Browser tests pass
- [ ] Production build passes
- [ ] Keyboard and reduced-motion checks pass
- [ ] Mobile interaction is usable
- [ ] GitHub Pages project-subpath deployment works
- [ ] README contains development, testing, content, attribution, and deployment instructions

---

## 20. Post-MVP backlog

Do not implement these before the MVP is stable:

- Semantic/vector search or an AI chatbot
- User accounts, cloud saves, or service-history records
- Multiple complete bicycle variants
- Animated 3D disassembly procedures
- Augmented reality
- Offline PWA/service worker
- Community-contributed repair procedures
- E-commerce or affiliate parts links
- Internationalization
- Custom domain and analytics
- CAD-exact measurements or maintenance reminders

A generative diagnostic assistant would require a separate safety and architecture review. GitHub Pages alone cannot protect a private AI API key.

---

## 21. Required implementation handoff

When reporting completion, the implementing agent must provide:

1. Features completed and features still pending
2. Model source, license, attribution, and whether it is real or placeholder
3. Guides and sources added
4. Test/build commands actually run and their results
5. Deployed URL if deployment was requested and authorized
6. Known limitations, especially content coverage, mobile performance, and component applicability
7. The next highest-value component family to document

Do not describe the entire modern bicycle as documented merely because the application shell and a few guides are complete. The repair library is intentionally designed to grow over time.
