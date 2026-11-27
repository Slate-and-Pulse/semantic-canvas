# Semantic Canvas: High-Level Description

## What it is

Semantic Canvas is a VS Code extension that turns notes, code snippets, documents and web pages into a zoomable canvas of cards. GitHub Copilot does the semantic work: it abstracts text into concepts, combines notes into new ideas, breaks them apart along different lenses, and arranges them by meaning.

The core idea is that **zoom is abstraction**. Zooming out shows concepts, zooming in shows summaries, and zooming in further shows the full text. Merging and splitting ideas are direct gestures on the canvas, and nothing is ever destroyed, so every step can be walked back.

## Core concepts

| Concept | Meaning |
| --- | --- |
| **Card** | One note or text section. It holds one or more text parts plus a model-generated title and summary. |
| **Zoom levels** | Abstract (concept title), Summary (one-sentence abstraction or synthesis), Detail (full editable text). |
| **Merged card** | A card built from several notes. It keeps every source note and shows a synthesis on top. |
| **Group** | A set of related cards in a labelled box (from theme grouping or an import). Zoomed far out, a group collapses into one node. |
| **History** | Every operation records what it replaced, which powers Back, Originals and pinch-apart. |
| **Canvas file** | A plain JSON `.semcanvas` file, saved with Ctrl+S, diffable in git, and compatible with VS Code undo and redo. |

## Architecture in brief

- **Extension host** (`extension.js`): the custom editor, every Copilot call through the VS Code Language Model API, URL fetching, file import and commands.
- **Webview** (`media/canvas.js`, `canvas.css`): the canvas, gestures, prompts, reply parsing and layout. It never touches the network. It sends prompts to the host and receives text back.
- **Theming**: all colours come from the active VS Code theme.

## Operations

### 1. Notes and cards

| Operation | How | Result |
| --- | --- | --- |
| Add a note | **+ Text** button, or **+ Note** on the empty canvas | New card, placed where it does not overlap others, text ready to edit |
| Add a selection | Select text in any editor, then **Add Selection to Canvas** (command palette or editor context menu) | Card with a clickable source such as `app.ts:12-18` that reopens that range |
| Edit text | Zoom to Detail and type in a card's text area | Text saved to the file. Leaving the field re-abstracts the card unless its summary is pinned |
| Delete | ✕ in the card header | Card removed |
| Move | Drag the card, or its grip handle at Detail zoom | Card repositioned |
| Open source | Click a card's source chip | Opens the file at the saved range, or the web page in your browser |
| Pull out | Select text inside a card at Detail zoom, then **Pull out** | Selected text becomes its own linked card. Back restores the original |

### 2. Abstraction and zoom

| Operation | How | Result |
| --- | --- | --- |
| Abstract | Automatic for every new or edited card | A 2 to 5 word concept title and a one-sentence abstraction |
| Zoom | Mouse wheel, pinch, or the zoom slider | Switches between Abstract, Summary and Detail |
| Pan | Drag the background | Moves the view |
| Fit | **Fit** button | Frames every card |
| Collapse groups | Zoom far out | Each group becomes one node showing its label, note count and a generated overview |
| Expand a group | Tap a collapsed node | Zooms in and shows the cards |
| Move a group | Drag a collapsed node | Moves every card in the group |
| Lazy abstraction | Zoom to imported sections | Only visible sections are sent to the model, so large imports stay cheap |

### 3. Merging ideas

| Operation | How | Result |
| --- | --- | --- |
| Merge | Drag a card onto another, then choose an intent | One merged card holding all source notes |
| Synthesize | Merge intent | A new insight that emerges from combining the notes, plus shared themes |
| Compare | Merge intent | What the notes agree on and where they pull apart, shown as chips |
| Resolve | Merge intent | A position or reframing that reconciles a conflict, plus what stays unresolved |
| Steer | Optional text in the merge sheet, for example "toward a decision" | Biases the result |
| Cancel a merge | ✕ in the merge sheet | The dragged card returns to where it was |
| Suggest merges | Organize menu | Pills between cards with a reason. Tap **Merge** to open the merge sheet, or ✕ to dismiss |

### 4. Taking ideas apart (Unfold)

| Operation | Result |
| --- | --- |
| Unfold: Parts | The card split into 2, 3 or 4 atomic ideas |
| Unfold: Logic | Premises, causes, effects, hidden assumptions and implications |
| Unfold: Terms | Key terms, entities, figures and open questions |
| Unfold: Examples | Concrete instances that illustrate the idea |
| Reverse | The strongest opposing or inverted statement, placed next to the card |

Unfold and Reverse keep the source card and connect the new cards to it with dashed lines.

### 5. Trust and provenance

| Operation | How | Result |
| --- | --- | --- |
| See sources | Tap a sentence of a merged summary | The contributing source notes are named (Summary zoom) or highlighted (Detail zoom) |
| Edit a summary | ✎ in the card header | Your wording replaces the model's and is pinned, marked **edited** |
| Regenerate | ⟳ in the card header | Asks the model again and replaces even a pinned summary |
| Offline marker | Automatic | A card shows an **offline** chip when it holds a local fallback instead of model output |
| Image | **Image** button | A small SVG illustration of the card's idea, sanitised before display |

### 6. History and undo

| Operation | Result |
| --- | --- |
| Back | Undoes the last step for that card (removes unfolded cards, restores merged notes, undoes a pull-out or an import) |
| Originals | Walks a merged card back through every merge to the raw notes |
| Pinch apart | Pinching a merged card with two fingers restores its source cards |
| Undo arrangement | Reverts the most recent organize, tidy or axis layout |
| Editor undo and redo | Ctrl+Z and Ctrl+Shift+Z restore earlier saved canvas states |

### 7. Organizing by meaning

| Operation | Result |
| --- | --- |
| Group by theme | Cards are clustered by meaning into labelled boxes and arranged in rows |
| Abstract ↔ Concrete | Cards are spread along a labelled axis by how abstract or concrete they are |
| Cause ↔ Effect | Cards are spread along a cause-to-effect axis |
| Suggest merges | See section 3 |
| Resolve overlaps | Moves overlapping cards apart. Placement of new cards avoids overlaps automatically |

### 8. Importing material

| Operation | How | Result |
| --- | --- | --- |
| Import a file | Link button or **Import File as Sections**, or right-click a `.md`, `.html` or `.txt` file in the Explorer | Sections become linked cards |
| Import a URL | **Import Web Page or Article from URL** | The extension fetches the page (http or https, text only, size capped) and imports it |
| Import the active editor | Link button | The open document becomes sections |
| Import the clipboard | Link button | Pasted Markdown, HTML or text becomes sections |

Every import splits the text by headings (Markdown headings or HTML `h1` to `h6`). It drops scripts and navigation from HTML, chunks long sections, caps the result at 30 cards, links sections to their parent headings, and wraps them in a group labelled with the document title. Cards keep a source link, and Back removes the whole import.

### 9. Files, models and commands

| Operation | Result |
| --- | --- |
| **Semantic Canvas: New Canvas** | Creates a `.semcanvas` file and opens it |
| Autosave | Edits are written to the file; pan and zoom are not |
| External changes | Undo, redo or a git checkout reloads the canvas |
| **Semantic Canvas: Select Language Model** | Choose the Copilot model family, or automatic |
| Settings | `semanticCanvas.modelFamily`, `semanticCanvas.fastModelFamily` (lighter model for titles and clustering), `semanticCanvas.maxImportBytes` |

All commands: New Canvas, Add Selection to Canvas, Import File as Sections, Import Web Page or Article from URL, Select Language Model.

## Safety and privacy

- Card text, and imported page text, is sent only to the Copilot model you select. There is no telemetry.
- Model replies are treated as data: JSON is validated, and SVG containing scripts, links or styles is rejected.
- The webview uses a nonce-based content security policy and has no network access.
- The extension gives the model no tools, so text embedded in an imported page cannot trigger actions.

## Status and limits

- The host and webview are tested separately against fakes (17 host tests, 34 webview tests). It has not yet run in a real VS Code with a live Copilot subscription.
- Copilot rate limits apply, and requests are queued two at a time.
- Models sometimes return invalid JSON. The card then shows an **offline** fallback, and Regenerate retries.
- The canvas is pointer-driven, with no keyboard navigation yet. Very large canvases (hundreds of cards) will be slow.

## Ideas for later

A `@canvas` chat participant, language-model tools so Copilot Chat can read and edit the canvas, symbol-aware code import, and cutting a card along a drawn line.
