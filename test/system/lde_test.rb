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
    assert_selector "#{EXPRESSION} mjx-container", count: 3, wait: 20
    assert_selector "#{ENVIRONMENT} .lde-label .lde-valid", count: 2

    red, green, blue = page.evaluate_script(<<~JS)
      (() => {
        const context = document.createElement("canvas").getContext("2d")
        context.fillStyle = getComputedStyle(document.querySelector(".lde-expression mjx-container")).color
        context.fillRect(0, 0, 1, 1)
        return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
      })()
    JS
    assert red > green && green > blue, "expected orange, got #{[ red, green, blue ]}"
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

  def assert_status(text)
    assert_selector "[data-markdown-editor-target=status]", exact_text: text, wait: 15
  end
end
