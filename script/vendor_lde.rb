# Vendors the Lurch Deductive Engine into public/lde/<commit>.
#
#   ruby script/vendor_lde.rb COMMIT
#
# Copies, unmodified, only the modules reachable from ENTRY_POINTS. See public/lde/README.md.
require "fileutils"
require "net/http"
require "set"

REPOSITORY = "kenmonks/lurch"
ENTRY_POINTS = %w[
  lde/src/index.js
  lde/src/experimental/global-validation.js
  lde/src/experimental/parsers/index.js
]
IMPORT = /^\s*(?:import|export)\s*(?:[\w$*{},\s]+?\bfrom\s*)?['"](\.{1,2}\/[^'"]+)['"]/

commit = ARGV.fetch(0) { abort "Usage: ruby script/vendor_lde.rb COMMIT" }
abort "Use the full 40-character commit id" unless commit.match?(/\A\h{40}\z/)

target = File.expand_path("../public/lde/#{commit}", __dir__)
abort "#{target} already exists" if File.exist?(target)

seen = Set.new
queue = ENTRY_POINTS.dup
sources = {}

Net::HTTP.start("raw.githubusercontent.com", use_ssl: true) do |http|
  while (path = queue.shift)
    next unless seen.add?(path)

    response = http.get("/#{REPOSITORY}/#{commit}/#{path}")
    abort "Could not fetch #{path}: #{response.code}" unless response.is_a?(Net::HTTPSuccess)

    sources[path] = response.body
    code = response.body.dup.force_encoding("UTF-8").gsub(%r{/\*.*?\*/}m, "").gsub(%r{^\s*//.*$}, "")
    code.scan(IMPORT) { |(specifier)| queue << File.expand_path(specifier, "/#{File.dirname(path)}").delete_prefix("/") }
  end
end

sources.each do |path, body|
  file = File.join(target, path.delete_prefix("lde/"))
  FileUtils.mkdir_p(File.dirname(file))
  File.binwrite(file, body)
end
puts "Vendored #{sources.size} files (#{sources.values.sum(&:bytesize) / 1024} KB) to #{target}"
