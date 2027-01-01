# Lurch Deductive Engine (LDE)

The folder named after a commit holds unmodified files from the `lde/` folder of
<https://github.com/kenmonks/lurch> at that commit: only the modules LoDE loads.

The LDE is by Nathan Carter, Ken Monks and contributors, and is licensed under LGPL-3.0
(`LGPL-3.0-only.txt`, which supplements `GPL-3.0-only.txt`). Its `dependencies/` folder holds third-party code:
Algebrite, big-integer and LSAT.

## Updating

1. Run `ruby script/vendor_lde.rb COMMIT` with a full commit id.
2. Change the commit in `config/importmap.rb`, then run `bin/rails test:system`.
3. Delete the old commit's folder.

The commit is part of the URL so that browsers never mix cached files from two versions.
