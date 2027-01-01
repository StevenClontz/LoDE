require "test_helper"

class HomeControllerTest < ActionDispatch::IntegrationTest
  test "guests can see the home page" do
    get root_path

    assert_response :success
    assert_select "nav a", text: "Sign in"
  end

  test "guests get the Markdown editor" do
    get root_path

    assert_select "[data-controller=markdown-editor]" do
      assert_select "textarea[data-markdown-editor-target=source]", text: /\$x\^2\$/
      assert_select "[data-markdown-editor-target=preview]"
    end
  end

  test "signed-in users see their email and a sign out button" do
    sign_in users(:member)
    get root_path

    assert_response :success
    assert_select "nav", text: /member@example.com/
    assert_select "nav button", text: "Sign out"
  end
end
