#!/bin/sh
# 세계 지리 계통의 원자료(countries-states-cities-database, ODbL)를 tools/geo/raw/ 에 내려받는다.
set -e
cd "$(dirname "$0")"
mkdir -p raw
BASE=https://raw.githubusercontent.com/dr5hn/countries-states-cities-database/master/json
curl -fsSL -o raw/countries.json "$BASE/countries.json"
curl -fsSL -o raw/states.json "$BASE/states.json"
echo "내려받음: raw/countries.json, raw/states.json"
