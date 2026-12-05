# Template Map

A constrained template parser, include graph analyzer and component-tree migrator. A separate source-scanning reference renderer checks exact output equality. The interface displays dependency edges, diagnostics, both output strings, migrated trees and source-located ASTs. Inputs are synthetic. Node.js 22+, no dependencies, offline.

## Run

```sh
cd templatemap
npm test
npm start
```

Open http://127.0.0.1:4420. Override with `PORT=4520 npm start`. No installation required.

Run the catalog example, edit its templates or context, and inspect the graph and outputs. Cycle and unsupported-syntax presets exercise failure paths. Outputs are displayed as text, never injected as HTML. Import/export JSON and export graph edges as CSV. Editing input removes stale output. Restore saved input requires recomputation.

## Supported language

Input is `{ "templates": { "name": "source" }, "entry": "name", "context": {} }`. Template names contain ASCII letters, digits, underscore, dot, slash or hyphen.

```text
Literal text is preserved exactly.
{{ product.name }}
{% include "header" %}
```

Bindings support dotted identifier paths: each segment starts with an ASCII letter or underscore, followed by ASCII letters, digits or underscores. Whitespace around a binding or directive is permitted. Includes require a double-quoted literal template name and use the same context as the caller. Repeated includes expand in order. Includes are references, not filesystem paths.

Binding values must be strings, finite numbers, booleans or null. Null produces an empty string, false produces `false`, and zero produces `0`. Missing paths are errors; inherited object properties are not looked up. Binding output escapes `&`, `<`, `>`, double quote and single quote. Literal text is unchanged. There are no expressions, calls, filters, loops, conditions, dynamic includes, assignments, comments or raw interpolation. Unsupported tokens and unterminated opening delimiters are rejected. Closing delimiters in literal text have no special meaning. No input code is evaluated.

## Migration and validation

1. Parse each template into text, binding and include nodes with source offsets, lines and columns.
2. Build all include edges; report unresolved references and cycles across the entire provided template set, including unreachable templates.
3. Migrate nodes to serializable `Fragment` trees containing `Text`, `Binding` and `Include` components. Bindings hold path arrays, includes hold component names.
4. Render the migrated tree with a component interpreter.
5. Independently scan the original source with a separate reference renderer. Compare strings exactly.

`referenceRender` uses neither AST nodes nor migrated components. It shares the documented grammar but performs its own source scan, context traversal and character escaping. Tests also assert literal expected strings, rather than relying only on the two renderers agreeing. A migrated tree can be serialized to JSON and rendered again with another valid context using `renderComponents`.

Parse/schema errors reject the request. Graph and render diagnostics return a result with `equivalent: false`. A successful equivalence result applies only to the supplied context and this documented subset. The component tree is a custom intermediate representation, not React, Vue, JSX or a production frontend migration.

## API and persistence

- `GET /api/health`: project slug `templatemap` and status.
- `GET /api/presets`: synthetic examples.
- `POST /api/run`: templates, entry and context → ASTs, graph, components, output, reference, diagnostics and metrics.
- `POST /api/export.csv`: input → deterministic include-edge CSV.
- `GET /api/saved`: last successful request's input/result, or 404. This can contain diagnostic findings.

Successful requests save `.artifacts/last-run.json` through a temporary-file rename. One server process serializes saves. Input is capped at 100 templates, 200,000 total source characters and 1 MB HTTP request size. Each renderer limits expansion to 10,000 template visits and 1,000,000 output characters. Cycles are diagnosed before rendering.

## Limits

This is a new documented subset, not compatibility with Liquid, Jinja, Handlebars or any existing template engine. It does not parse HTML, validate HTML contexts, preserve framework behavior, generate a deployable frontend, resolve filesystem includes or validate output visually. Equivalence is exact string equality for one input context, not a proof for all contexts. Literal template text is preserved; arbitrary HTML structure is not interpreted. Graph layout is a simple alternating list rather than a graph-layout algorithm. There is no source-map back to a framework project, round-trip rewrite or incremental build. Persistence retains one last run, without cross-process locking.

## Convenience launchers

From this directory, `./run.sh` starts this project and `./test.sh` runs its native test suite. These scripts change to their own directory, so they also work when invoked by absolute path.

## License

MIT. See `LICENSE`.
