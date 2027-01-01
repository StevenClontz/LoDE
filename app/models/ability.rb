# See https://github.com/CanCanCommunity/cancancan/blob/develop/docs/define_check_abilities.md
class Ability
  include CanCan::Ability

  def initialize(user)
    return if user.nil?

    can [ :read, :update, :destroy ], User, id: user.id

    can :manage, :all if user.admin?
  end
end
