#!/bin/bash
# The whole run. The light tests go first: a red one says where the defect is, before the slow drawings at random start.
set -e
# The subshell keeps GLOBIGNORE off the drawings at random below.
(GLOBIGNORE='skills/holo/flowchart-generated-*'; node --test skills/the-way/the-way-report/*.test.mjs skills/holo/*.test.mjs)
./test-generated.sh skills/holo/flowchart-generated-*.test.mjs
python3 -c 'import json; json.load(open(".claude-plugin/plugin.json"))'
python3 -c 'import json; json.load(open(".claude-plugin/marketplace.json"))'
