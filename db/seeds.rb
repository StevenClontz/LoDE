# Idempotent: safe to run repeatedly with bin/rails db:seed.

# Optional development admin, e.g. ADMIN_EMAIL=me@example.com ADMIN_PASSWORD=... bin/rails db:seed
if Rails.env.development? && ENV["ADMIN_EMAIL"].present? && ENV["ADMIN_PASSWORD"].present?
  admin = User.find_or_initialize_by(email: ENV["ADMIN_EMAIL"].strip.downcase)
  admin.password = ENV["ADMIN_PASSWORD"] if admin.new_record?
  admin.admin = true
  admin.save!
end
