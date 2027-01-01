require "test_helper"
require "capybara/selenium/driver"

# Capybara 3.40 resets sessions by clearing storage for origin "*", which recent Chrome versions reject
# as an invalid URL. Clear cookies directly instead. Local storage is not reset; the app doesn't use it.
# Remove this once a Capybara release fixes it.
module ChromeSessionReset
  private

  def execute_cdp(command, params = {})
    if command == "Storage.clearDataForOrigin" && params[:origin] == "*"
      super("Network.clearBrowserCookies")
    else
      super
    end
  end
end
Capybara::Selenium::Driver::ChromeDriver.prepend(ChromeSessionReset)

class ApplicationSystemTestCase < ActionDispatch::SystemTestCase
  driven_by :selenium, using: :headless_chrome, screen_size: [ 1400, 1000 ]
end
