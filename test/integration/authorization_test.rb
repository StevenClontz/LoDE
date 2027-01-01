require "test_helper"

class AuthorizationTest < ActionDispatch::IntegrationTest
  class ProbeController < ApplicationController
    def restricted
      authorize! :manage, :all
      head :ok
    end

    def unchecked
      head :ok
    end
  end

  setup do
    # Routes load lazily, so make sure the real ones exist before adding to them.
    Rails.application.reload_routes_unless_loaded
    Rails.application.routes.disable_clear_and_finalize = true
    Rails.application.routes.draw do
      get "/probe/restricted", to: "authorization_test/probe#restricted"
      get "/probe/unchecked", to: "authorization_test/probe#unchecked"
    end
  ensure
    Rails.application.routes.disable_clear_and_finalize = false
  end

  teardown { Rails.application.reload_routes! }

  test "guests are sent to sign in" do
    get "/probe/restricted"

    assert_redirected_to new_user_session_path
  end

  test "signed-in users are sent home with an alert" do
    sign_in users(:member)
    get "/probe/restricted"

    assert_redirected_to root_path
    assert_equal "You are not authorized to access this page.", flash[:alert]
  end

  test "turbo form submissions are redirected too" do
    get "/probe/restricted", headers: { "Accept" => "text/vnd.turbo-stream.html, text/html, application/xhtml+xml" }

    assert_redirected_to new_user_session_path
  end

  test "non-HTML requests are forbidden" do
    get "/probe/restricted", headers: { "Accept" => "application/json" }

    assert_response :forbidden
  end

  test "admins are allowed" do
    sign_in users(:admin)
    get "/probe/restricted"

    assert_response :success
  end

  test "actions that skip authorization raise" do
    assert_raises(CanCan::AuthorizationNotPerformed) { get "/probe/unchecked" }
  end
end
