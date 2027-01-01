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

## Tests and checks

```sh
bin/rails test
bin/rubocop
bin/brakeman
```

## Authentication and authorization

- [Devise](https://github.com/heartcombo/devise) handles accounts. Sign-up is open and does not require email confirmation.
- [CanCanCan](https://github.com/CanCanCommunity/cancancan) permissions live in `app/models/ability.rb`.
  Users manage their own account; users with `admin: true` manage everything.
- Every controller action must authorize (`authorize!` or `load_and_authorize_resource`) or opt out with `skip_authorization_check`.
