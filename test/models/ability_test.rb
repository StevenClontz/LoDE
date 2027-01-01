require "test_helper"

class AbilityTest < ActiveSupport::TestCase
  test "guests can do nothing with users" do
    ability = Ability.new(nil)

    assert ability.cannot?(:read, users(:member))
    assert ability.cannot?(:create, User)
  end

  test "users can manage only their own account" do
    ability = Ability.new(users(:member))

    %i[read update destroy].each do |action|
      assert ability.can?(action, users(:member)), "should be able to #{action} self"
      assert ability.cannot?(action, users(:other)), "should not be able to #{action} others"
    end
    assert ability.cannot?(:create, User)
  end

  test "admins can manage everything" do
    ability = Ability.new(users(:admin))

    assert ability.can?(:manage, users(:other))
    assert ability.can?(:manage, :all)
  end
end
