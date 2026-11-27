#!/bin/sh
# Pretendard 원본 글꼴(OTF)을 tools/font-src/ 에 받는다. (SIL OFL 1.1)
set -e
cd "$(dirname "$0")"
tmp=$(mktemp -d)
(cd "$tmp" && npm pack pretendard@1.3.9 >/dev/null && tar xzf pretendard-*.tgz)
mkdir -p font-src
for w in Regular Bold ExtraBold; do cp "$tmp/package/dist/public/static/Pretendard-$w.otf" font-src/; done
cp "$tmp/package/dist/LICENSE.txt" font-src/OFL.txt
rm -rf "$tmp"
echo "tools/font-src/ 준비 완료"
