# alecsplus-skills

Skills for Claude Code. The first skill is `the-way`; how the skills work is in [`skills/the-way/SPEC.md`](skills/the-way/SPEC.md).

@skills/the-way/THE-WAY.md
@skills/the-way/THE-WAY-USAGE.md

## Checks

No build. Two tests: `node --test skills/the-way/the-way-report/*.test.mjs` for the script of `the-way-report`, and `node --test skills/holo/*.test.mjs` for holo (the page helper and `draw.mjs`). The full run in `cantiere.json` puts the drawings at random (`skills/holo/flowchart-generated-*`) on Node 24, through `test-generated.sh`: on the same drawings it spends less than half the processor Node 18 does. Before a release, run them and then, from the repo root (the first line loads `plugin.json`, the second `marketplace.json`):

```sh
python3 -c 'import json; json.load(open(".claude-plugin/plugin.json"))'
python3 -c 'import json; json.load(open(".claude-plugin/marketplace.json"))'
for s in $(python3 -c 'import json; print(" ".join(json.load(open(".claude-plugin/plugin.json"))["skills"]))'); do head -5 "$s/SKILL.md" | grep -q "^name: $(basename "$s")$" || echo "bad or missing SKILL.md: $s"; done
grep -n '1\.[0-9]\.[0-9]' .claude-plugin/plugin.json skills/the-way/the-way-setup/SKILL.md skills/the-way/the-way-global-setup/SKILL.md skills/the-way/THE-WAY-USAGE.md 2>/dev/null
```

The last line must show the same version everywhere (the only other hit is the *before 1.1.0* in `the-way-setup`, which is not a version number).
