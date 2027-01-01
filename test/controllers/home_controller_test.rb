require "test_helper"

class HomeControllerTest < ActionDispatch::IntegrationTest
  test "guests can see the home page" do
    get root_path

    assert_response :success
    assert_select "nav a", text: "Sign in"
  end

  test "signed-in users see their email and a sign out button" do
    sign_in users(:member)
    get root_path

    assert_response :success
    assert_select "nav", text: /member@example.com/
    assert_select "nav button", text: "Sign out"
  end
end
