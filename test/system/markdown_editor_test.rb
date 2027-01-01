require "application_system_test_case"

class MarkdownEditorTest < ApplicationSystemTestCase
  PREVIEW = "[data-markdown-editor-target=preview]"

  setup do
    visit root_path
    assert_selector ".cm-content"
  end

  test "typing updates the preview without a reload" do
    page.execute_script("window.notReloaded = true")
    write "# Hello"
    assert_selector "#{PREVIEW} h1", exact_text: "Hello"

    find(".cm-content").send_keys " **world**"
    assert_selector "#{PREVIEW} h1 strong", exact_text: "world"
    assert page.evaluate_script("window.notReloaded")
  end

  test "typesets inline and display math" do
    write "Inline $x^2$ here\n\n$$\na\n- b\n$$\n"

    assert_selector "#{PREVIEW} mjx-container", count: 2, wait: 20
    assert_selector "#{PREVIEW} mjx-container[display=true]", count: 1
    assert_no_selector "#{PREVIEW} li"
  end

  test "Markdown does not mangle TeX" do
    write "$a_1 * b_1 * c_1$ and $\\{x\\}$"

    assert_selector "#{PREVIEW} mjx-container", count: 2, wait: 20
    assert_no_selector "#{PREVIEW} em"
    assert_no_selector "#{PREVIEW} mjx-merror"
  end

  test "prices, escaped dollars and code are not math" do
    write "Costs $5 and $10, or \\$x\\$, or `$y$`"

    assert_selector PREVIEW, exact_text: "Costs $5 and $10, or $x$, or $y$"
    assert_no_selector "#{PREVIEW} .math"
  end

  test "strips unsafe HTML" do
    write <<~MARKDOWN
      safe <img src="x" onerror="window.hacked = true"> <b data-controller="flash">bold</b>

      <script>window.hacked = true</script>

      [link](javascript:window.hacked=true)
    MARKDOWN

    assert_selector "#{PREVIEW} b", exact_text: "bold"
    assert_no_selector "#{PREVIEW} script", visible: :all
    assert_no_selector "#{PREVIEW} [onerror], #{PREVIEW} [data-controller], #{PREVIEW} [href^=javascript]"
    assert_nil page.evaluate_script("window.hacked")
  end

  test "navigating away and back leaves one working editor" do
    click_on "Sign in"
    assert_selector "h1", exact_text: "Sign in"
    page.go_back

    assert_selector ".cm-editor", count: 1
    write "back again"
    assert_selector PREVIEW, exact_text: "back again"
  end

  private

  # Replaces the whole document. Setting it in one step avoids auto-closed brackets and list continuation.
  def write(markdown)
    page.execute_script(<<~JS, find(".cm-content"), markdown)
      const [content, text] = arguments
      content.focus()
      document.execCommand("selectAll")
      const data = new DataTransfer()
      data.setData("text/plain", text)
      content.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }))
    JS
  end
end
