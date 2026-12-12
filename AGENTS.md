<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- All financial logic lives in `src/lib/finance/` as pure functions with no React or network code; the chat UI only renders the `Reply` returned by `answer()`. Why: answers stay deterministic and unit-testable, and Stage 2 can swap the data source without touching the UI.
- Money is integer cents with the Plaid sign (positive = outflow, negative = inflow); format only through `formatUsd`. Why: no floating-point drift and one convention shared with the future Plaid source.
- Account balances and the `includedInSpending` flag are taken as reported in the imported snapshot JSON (`src/lib/finance/*.json`, parsed and validated in `data.ts`); never derive opening balances, re-deduct pending items or reclassify spending. Why: the snapshot is the source of truth and must not be reinterpreted.
- Period presets, category list and account list are derived from the snapshot, not hard-coded. Why: replacing the JSON must keep filters consistent with the history.
- Every `Reply` carries `source` and `period`; unsupported questions return the honest fallback instead of an estimate. Why: challenge requirement not to invent values.
- Tests live in `src/test/` and assert hand-checked values for every calculation, filter and sign rule; update them when the sample data changes.
- Chat state lives in `ChatProvider` mounted in `__root.tsx`; filters live in the URL search of `/`. Why: the conversation survives navigation to other pages and filters are shareable.
- UI text, docs and README are in Brazilian Portuguese.