#!/usr/bin/env bash
# Rebuild vendor/tailwind.min.css after adding new Tailwind classes to index.html or any js/*.js screen
set -e
cd "$(dirname "$0")/.."
npx --yes tailwindcss@3.4.17 -c tools/tailwind.config.js -i tools/tailwind.input.css -o vendor/tailwind.min.css --minify
