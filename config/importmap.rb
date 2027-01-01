# Pin npm packages by running ./bin/importmap

pin "application"
pin "@hotwired/turbo-rails", to: "turbo.min.js"
pin "@hotwired/stimulus", to: "stimulus.min.js"
pin "@hotwired/stimulus-loading", to: "stimulus-loading.js"
# Loaded on demand, so pages without the editor don't download it
pin_all_from "app/javascript/controllers", under: "controllers", preload: false
pin_all_from "app/javascript/lib", under: "lib", preload: false
pin_all_from "app/javascript/workers", under: "workers", preload: false

# Lurch Deductive Engine, vendored by script/vendor_lde.rb. Served from public/ because its files import each
# other by relative path, which fingerprinted names would break.
lde = "/lde/65e3310242248866ae9a2d6ab8252b0af08ac97d/src/experimental"
pin "lde/engine", to: "#{lde}/global-validation.js", preload: false
pin "lde/parser", to: "#{lde}/parsers/index.js", preload: false

pin "@codemirror/lang-markdown", to: "@codemirror--lang-markdown.js", preload: false # @6.5.3
pin "@codemirror/state", to: "@codemirror--state.js", preload: false # @6.7.6
pin "@codemirror/view", to: "@codemirror--view.js", preload: false # @6.44.5
pin "codemirror", preload: false # @6.0.2
pin "dompurify", preload: false # @3.5.3
pin "marked", preload: false # @18.4.5
pin "@codemirror/autocomplete", to: "@codemirror--autocomplete.js", preload: false # @6.20.4
pin "@codemirror/commands", to: "@codemirror--commands.js", preload: false # @6.11.2
pin "@codemirror/lang-css", to: "@codemirror--lang-css.js", preload: false # @6.3.1
pin "@codemirror/lang-html", to: "@codemirror--lang-html.js", preload: false # @6.4.12
pin "@codemirror/lang-javascript", to: "@codemirror--lang-javascript.js", preload: false # @6.2.5
pin "@codemirror/language", to: "@codemirror--language.js", preload: false # @6.13.1
pin "@codemirror/lint", to: "@codemirror--lint.js", preload: false # @6.9.8
pin "@codemirror/search", to: "@codemirror--search.js", preload: false # @6.7.3
pin "@codemirror/streamparser", to: "@codemirror--streamparser.js", preload: false # @6.0.0
pin "@lezer/common", to: "@lezer--common.js", preload: false # @1.5.7
pin "@lezer/css", to: "@lezer--css.js", preload: false # @1.3.9
pin "@lezer/highlight", to: "@lezer--highlight.js", preload: false # @1.2.5
pin "@lezer/html", to: "@lezer--html.js", preload: false # @1.3.14
pin "@lezer/javascript", to: "@lezer--javascript.js", preload: false # @1.5.8
pin "@lezer/lr", to: "@lezer--lr.js", preload: false # @1.4.14
pin "@lezer/markdown", to: "@lezer--markdown.js", preload: false # @1.8.3
pin "@marijn/find-cluster-break", to: "@marijn--find-cluster-break.js", preload: false # @1.0.4
pin "crelt", preload: false # @1.0.7
pin "style-mod", preload: false # @4.1.5
pin "w3c-keyname", preload: false # @2.2.8
