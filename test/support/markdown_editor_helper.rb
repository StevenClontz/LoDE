# For system tests of the homepage editor. Opens it before each test.
module MarkdownEditorHelper
  extend ActiveSupport::Concern

  PREVIEW = "[data-markdown-editor-target=preview]"

  included do
    setup do
      visit root_path
      assert_selector ".cm-content"
    end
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
