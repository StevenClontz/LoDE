require "test_helper"

class AuthenticationTest < ActionDispatch::IntegrationTest
  test "signing up creates a user and signs them in" do
    assert_difference "User.count", 1 do
      post user_registration_path, params: { user: sign_up_params }
    end

    assert_redirected_to root_path
    follow_redirect!
    assert_select "nav", text: /new@example.com/
  end

  test "invalid sign up shows errors" do
    assert_no_difference "User.count" do
      post user_registration_path, params: { user: sign_up_params.merge(password_confirmation: "nope") }
    end

    assert_response :unprocessable_content
    assert_select "#error_explanation li"
  end

  test "sign up cannot grant admin" do
    post user_registration_path, params: { user: sign_up_params.merge(admin: true) }

    assert_not User.find_by!(email: "new@example.com").admin?
  end

  test "account update cannot grant admin" do
    sign_in users(:member)
    put user_registration_path, params: {
      user: { email: "renamed@example.com", current_password: "password", admin: true }
    }

    assert_equal "renamed@example.com", users(:member).reload.email
    assert_not users(:member).admin?
  end

  test "signing in and out" do
    post user_session_path, params: { user: { email: "member@example.com", password: "password" } }
    assert_redirected_to root_path
    follow_redirect!
    assert_select "nav button", text: "Sign out"

    delete destroy_user_session_path
    assert_redirected_to root_path
    follow_redirect!
    assert_select "nav a", text: "Sign in"
  end

  test "signing in with a wrong password fails" do
    post user_session_path, params: { user: { email: "member@example.com", password: "wrong" } }

    assert_response :unprocessable_content
    assert_select "[role=alert]", text: /Invalid/
  end

  test "account and password pages render" do
    get new_user_password_path
    assert_response :success

    get edit_user_password_path(reset_password_token: "token")
    assert_response :success

    sign_in users(:member)
    get edit_user_registration_path
    assert_response :success
  end

  private

  def sign_up_params
    { email: "new@example.com", password: "password", password_confirmation: "password" }
  end
end
