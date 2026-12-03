#!/bin/sh
# tester/tools/embed-spec.sh — copy a design-spec .docx into the tester and embed it for file:// use.
#   sh tester/tools/embed-spec.sh "path/to/Design Specification vX.Y.docx"
# Without an argument it re-embeds tester/spec/design-spec.docx.
set -e
DIR="$(cd "$(dirname "$0")/.." && pwd)"
if [ -n "$1" ]; then cp "$1" "$DIR/spec/design-spec.docx"; fi
{ printf 'window.TESTER_SPEC_DOCX_B64 = "'; base64 < "$DIR/spec/design-spec.docx" | tr -d '\n'; printf '";\n'; } > "$DIR/spec/design-spec.docx.js"
echo "Embedded $(wc -c < "$DIR/spec/design-spec.docx" | tr -d ' ') bytes into spec/design-spec.docx.js"
