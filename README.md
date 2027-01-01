# LoDE
Markdown-based implementation of LDE (Lurch Deductive Engine)

## Development

Requires the Ruby version in `.ruby-version`. Node is not needed.

```sh
bin/setup --skip-server   # install gems and prepare the SQLite database
bin/dev                   # run Rails and the Tailwind watcher on http://localhost:3000
```

To create a development admin account (or promote an existing one):

```sh
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=choose-one bin/rails db:seed
```

## Markdown editor

The homepage has a [CodeMirror](https://codemirror.net) editor with a live preview. Nothing is saved.

- Text is GitHub-flavored Markdown, rendered in the browser by `marked` and sanitized by `DOMPurify`.
- Math uses `$x^2$` inline and `$$x^2$$` for display. Write `\$` for a literal dollar sign.
- [MathJax](https://www.mathjax.org) loads from the jsDelivr CDN. Without internet access, math stays as raw TeX.
- When upgrading MathJax, change both the version and the integrity hash in `app/javascript/lib/mathjax.js`.

## Logic

The [Lurch Deductive Engine](https://github.com/kenmonks/lurch/tree/main/lde) checks the logic in a document as you
type, in a background worker. Only expressions are checked; everything else is prose.

| Write | Meaning |
| --- | --- |
| `%x+y=0%` | An expression in Lurch notation, on one line. Write `\%` for a literal percent sign. |
| `%%theorem` … `%%` | An environment, with each marker on its own line. Environments can be nested and indented. |

Environments are `theorem`, `lemma`, `corollary`, `proof`, `subproof`, `rule`, `axiom`, `definition`, `premise` and
`recall`. Inside them, indented text is never a code block; use fences for code.

```
%%theorem
  %If Gina loves chocolate% then we know that %Gina loves chocolate%.
%%
%%proof
  %Assume Gina loves chocolate%.
%%
```

The editor shows expressions in orange, `%%` markers in blue, and the contents of environments on a light blue background.

Marks show the result: ✓ justified, ? not justified by what comes before it, ✗ an error. Hover over a mark for details.
No rules are built in, so write the ones you need in `%%rule` environments.

The engine is vendored in `public/lde`; its README explains how to update it.

## Tests and checks

```sh
bin/rails test
bin/rails test:system   # needs Chrome and internet access
bin/rubocop
bin/brakeman
```

## Authentication and authorization

- [Devise](https://github.com/heartcombo/devise) handles accounts. Sign-up is open and does not require email confirmation.
- [CanCanCan](https://github.com/CanCanCommunity/cancancan) permissions live in `app/models/ability.rb`.
  Users manage their own account; users with `admin: true` manage everything.
- Every controller action must authorize (`authorize!` or `load_and_authorize_resource`) or opt out with `skip_authorization_check`.
