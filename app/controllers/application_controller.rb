class ApplicationController < ActionController::Base
  # Only allow modern browsers supporting webp images, web push, badges, import maps, CSS nesting, and CSS :has.
  allow_browser versions: :modern

  # Changes to the importmap will invalidate the etag for HTML responses
  stale_when_importmap_changes

  # Raise if an action neither authorizes nor calls skip_authorization_check.
  check_authorization unless: :devise_controller?

  rescue_from CanCan::AccessDenied, with: :access_denied

  private

  def access_denied(exception)
    # Turbo form submissions ask for turbo_stream but follow redirects like HTML ones.
    if !request.format.html? && !request.format.turbo_stream?
      head :forbidden
    elsif user_signed_in?
      redirect_to root_path, alert: exception.message, status: :see_other
    else
      redirect_to new_user_session_path, alert: t("devise.failure.unauthenticated"), status: :see_other
    end
  end
end
