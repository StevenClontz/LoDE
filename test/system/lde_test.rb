require "application_system_test_case"
require "support/markdown_editor_helper"

class LdeTest < ApplicationSystemTestCase
  include MarkdownEditorHelper

  EXPRESSION = "#{PREVIEW} .lde-expression"
  ENVIRONMENT = "#{PREVIEW} .lde-environment"

  RULES = <<~MARKDOWN
    %Declare and%

    %%rule
    %If W and V% then %W% and %V%.
    %%
  MARKDOWN

  test "shows environments as boxes and expressions in orange, and checks them" do
    write <<~MARKDOWN
      %%theorem
      %If Gina loves chocolate% then we know that %Gina loves chocolate%.
      %%
      %%proof
      %Assume Gina loves chocolate%.
      %%
    MARKDOWN

    assert_status "1 justified"
    assert_selector ENVIRONMENT, count: 2
    assert_selector "#{ENVIRONMENT} .lde-label", text: /theorem/i
    assert_selector "#{ENVIRONMENT} .lde-label", text: /proof/i
    assert_selector EXPRESSION, count: 3
    assert_equal [ "If Gina loves chocolate", "Gina loves chocolate", "Assume Gina loves chocolate" ], expression_texts
    assert_no_selector "#{PREVIEW} mjx-container"
    assert_selector "#{ENVIRONMENT} .lde-label .lde-valid", count: 2

    assert_orange ".lde-expression"
  end

  test "typesets only the mathematical parts of expressions" do
    {
      "x+y=0" => [ "", 1 ],
      "If P then Q" => [ "If  then ", 2 ],
      "x is an element of A" => [ " is an element of ", 2 ],
      "2+2=4 by arithmetic" => [ " by arithmetic", 1 ],
      "Gina loves chocolate implies Bob is happy" => [ "Gina loves chocolateBob is happy", 1 ],
      "loves(Gina, chocolate)" => [ "loves(Gina, chocolate)", 0 ],
      "(Gina loves chocolate or Bob is happy) and Tom is sad" =>
        [ "(Gina loves chocolate or Bob is happy) and Tom is sad", 0 ]
    }.each do |source, (words, formulas)|
      write "%#{source}%"

      assert_selector "#{EXPRESSION} mjx-container", count: formulas, wait: 20
      assert_selector EXPRESSION, count: 1
      assert_equal words, own_text(".lde-expression"), source
      assert_no_selector "#{PREVIEW} mjx-merror"
    end

    write "%x+y=0%"
    assert_selector "#{EXPRESSION} mjx-container"
    assert_orange ".lde-expression mjx-container"
  end

  test "a document without math does not load MathJax" do
    visit new_user_session_path
    page.execute_script(<<~JS)
      fetch("/").then((response) => response.text()).then((html) => {
        const editor = new DOMParser().parseFromString(html, "text/html").querySelector("[data-controller=markdown-editor]")
        editor.querySelector("textarea").textContent = "%Gina loves chocolate%"
        document.querySelector("main").replaceChildren(editor)
      })
    JS

    assert_status "1 not justified"
    assert_equal [ "Gina loves chocolate" ], expression_texts
    assert_nil page.evaluate_script("window.MathJax")

    write "%Gina loves chocolate% and %x=1%"
    assert_selector "#{EXPRESSION} mjx-container", count: 1, wait: 20
  end

  test "marks each claim as justified or not" do
    write <<~MARKDOWN
      #{RULES}
      %%proof
      %Assume P and Q%. Then %P%, but not %R%.
      %%
    MARKDOWN

    assert_status "1 not justified, 1 justified"
    assert_selector "#{EXPRESSION} .lde-valid[title='Justified']", count: 1
    assert_selector "#{EXPRESSION} .lde-unjustified", count: 1
    assert_selector "#{ENVIRONMENT} .lde-label .lde-unjustified", count: 1
  end

  test "reports declaration errors" do
    write "%Let x%\n\n%Let x%"

    assert_status "1 error"
    assert_selector "#{EXPRESSION} .lde-error[title*='Already in use: x']"
  end

  test "indentation does not change the meaning" do
    lines = [
      "%%proof",
      "1%Assume P%. So:",
      "1",
      "1- %P%",
      "1  - nested item",
      "1",
      "1%%subproof",
      "2%Assume Q%. So %Q%.",
      "1%%",
      "1```",
      "1%%theorem",
      "1```",
      "%%"
    ]
    { "none" => "", "two spaces" => "  ", "four spaces" => "    ", "tab" => "\t", "eight spaces" => " " * 8 }.each do |name, unit|
      write "#{name}\n\n" + lines.map { |line| line.sub(/\A\d/) { |depth| unit * depth.to_i } }.join("\n")

      assert_selector "#{PREVIEW} p", exact_text: name
      assert_selector ENVIRONMENT, count: 2
      assert_selector "#{ENVIRONMENT} #{ENVIRONMENT.split.last}", count: 1
      assert_selector "#{ENVIRONMENT} li li", count: 1
      assert_selector "#{PREVIEW} pre", count: 1, text: "%%theorem"
      assert_selector EXPRESSION, count: 4
      assert_status "2 justified"
    end
  end

  test "uneven indentation is not mistaken for code" do
    write "%%proof\n%Assume P%.\n\n        So %P%.\n%%"

    assert_status "1 justified"
    assert_selector EXPRESSION, count: 2
    assert_no_selector "#{PREVIEW} pre"
  end

  test "an environment ends a list or paragraph before it, and text can follow it" do
    write "- item\n%%proof\n%Assume P%\n\n%P%\n%%\nafter"

    assert_selector ENVIRONMENT, count: 1
    assert_no_selector "#{PREVIEW} li .lde-environment"
    assert_selector "#{PREVIEW} > p", exact_text: "after"
    assert_status "1 justified"
  end

  test "the editor highlights expressions and environments" do
    write <<~MARKDOWN
      # About %P%
      Costs 50%, or 60%; `%Q%`, $5\\%$ then \\%R\\%
      %%theorem
      prose %a*b*c=0%

              deeply indented %If S%
          %%proof
          %T%
          %%
      %%
      ```
      %%rule
      %U%
      ```
    MARKDOWN

    assert_selector ".cm-lde-marker", count: 4
    assert_equal [ "%P%", "%a*b*c=0%", "%If S%", "%T%" ], all(".cm-lde-expression").map(&:text)
    assert_equal [ "%%theorem", "%%proof", "%%", "%%" ], all(".cm-lde-marker").map { |line| line.text.strip }
    assert_selector ".cm-lde-environment", count: 8
    assert_orange ".cm-lde-expression"
    red, green, blue = rgb(".cm-lde-marker")
    assert blue > green && blue > red, "expected blue, got #{[ red, green, blue ]}"
  end

  test "syntax errors are explained and do not stop other checks" do
    write "%Assume P%, %x+%, %P%"

    assert_selector ".lde-syntax-error[title*='operator']", text: "x+"
    assert_status "1 error, 1 justified"
  end

  test "unknown and unclosed environments say so" do
    write "%%theorm\n%Q%\n%%\n\n%%proof\n%Assume P% so %P%"

    assert_selector ".lde-unknown .lde-note", text: "Unknown environment"
    assert_selector "#{ENVIRONMENT}:not(.lde-unknown) .lde-note", text: "Not closed"
    assert_status "1 justified"
    assert_no_selector ".lde-unknown .lde-mark"
  end

  test "ordinary percentages, code and math are not expressions" do
    write "Both 50%, or 60%, and 5% of 20% is; \\%P\\% and `%Q%` and $5\\%$ then 10%-20%"

    assert_selector PREVIEW, text: "Both 50%, or 60%, and 5% of 20% is; %P% and %Q%"
    assert_no_selector EXPRESSION
  end

  test "fast edits end with marks for the final text" do
    12.times { |index| write "%Assume P%. Step #{index}: %#{index.even? ? "P" : "Q"}%" }

    assert_selector PREVIEW, text: "Step 11"
    assert_status "1 not justified"
    assert_selector "#{PREVIEW} .lde-mark", count: 1
  end

  test "the sample document is fully justified" do
    assert_status "4 justified"
    assert_no_selector "#{PREVIEW} .lde-unjustified, #{PREVIEW} .lde-error, #{PREVIEW} .lde-syntax-error"
  end

  private

  # The text of each expression, without its mark.
  def expression_texts
    page.evaluate_script(<<~JS)
      [...document.querySelectorAll(".lde-expression")].map((element) => {
        const copy = element.cloneNode(true)
        copy.querySelectorAll(".lde-mark").forEach((mark) => mark.remove())
        return copy.textContent
      })
    JS
  end

  # Only the text directly in the element: not formulas or marks.
  def own_text(selector)
    page.evaluate_script(<<~JS, selector)
      [...document.querySelector(arguments[0]).childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent).join("")
    JS
  end

  def assert_orange(selector)
    red, green, blue = rgb(selector)
    assert red > green && green > blue, "expected orange, got #{[ red, green, blue ]}"
  end

  def rgb(selector)
    page.evaluate_script(<<~JS, selector)
      ((selector) => {
        const context = document.createElement("canvas").getContext("2d")
        context.fillStyle = getComputedStyle(document.querySelector(selector)).color
        context.fillRect(0, 0, 1, 1)
        return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
      })(arguments[0])
    JS
  end

  def assert_status(text)
    assert_selector "[data-markdown-editor-target=status]", exact_text: text, wait: 15
  end
end
