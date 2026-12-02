# K20 — Dev refresh: PASS

2026-11-05. Host `vladimir-CompName`; SSH cwd `/home/vladimir/Documents/TakeRoom`; Git/Make root `prog`.
Owner request «обнови дев», scoped task `memory/plans/0063-tasks/K20-dev-refresh.md`.

- Live URL preserved: https://licensed-downloadable-observe-swap.trycloudflare.com
- Current revision label: `9a0caee4b33c21582897c13cd478190cd974b095`.
- New web image: `sha256:1d549d4c82cb7efb3520a685b2277a57a39fbadca6c31d9fbc82c4324e6ecdea`.
- New healthy web container: `991a2d6e185d59288bce4e08c8b3a9a84bdde7b7a30eaae362f6ef48e38b18c3`.
- Source583 digest: `6a1a80ef59c88fdff191ea4f394b52a20e7bfb997898025b784123652f74da5f`. New documented manifest serialization: SHA256 of UTF-8 JSON object mapping relative paths to per-file SHA256, sorted keys and compact comma/colon separators, no final newline in digest input. Includes all files in apps/web/src and apps/web/.storybook. This differs in serialization from B12 digest; all583 before/after hashes match exactly.
- This is a current working-tree build after the commit, including the pre-existing uncommitted CityPicker baseline and dependency inputs. It is not claimed as a clean-checkout build.
- API/DB/tunnel container IDs, images, mounts and statuses exactly equal before/after snapshots. API and DB remain healthy; tunnel remains running. No restart/recreate of these services. Existing .env bytes unchanged (hash compared without exposing values).
- Only web image built and web container recreated. No migration, seed, reset, API build, config/source/dependency modification, Git commit/push, or tunnel restart.
- Rollback retained: `takeroom-web:k20-rollback-20261105` → previous image `sha256:89a1b1cb7d939a7a2b814f06e47dddd02aa418a624dfcc6c3c8dc700b7c52129`; rollback was not needed.

## Verification

Build attempt1 PASS; recreate/health attempt1 PASS; HTTP smoke attempt1 PASS.
Ten GET checks passed across local8080 and existing HTTPS: home, /api/health, public location deep link, index-linked JavaScript and CSS. Expected MIME verified. Both index responses and four JS/CSS responses exactly match files in the new runtime image. No browser acceptance or application mutations performed.
Fresh prior `make check` PASS reused from publication-check.log; full gates and STOP3 cases not replayed. Existing native/source-only/K19f raw harness boundaries remain unchanged.

## Exact deployment commands

All commands execute via direct SSH, with shell=/bin/sh and login=false on the CLI:
```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && docker tag sha256:89a1b1cb7d939a7a2b814f06e47dddd02aa418a624dfcc6c3c8dc700b7c52129 takeroom-web:k20-rollback-20261105'
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && docker compose --project-directory prog -p takeroom -f prog/compose.yaml -f prog/compose.demo.yaml build --build-arg SOURCE_REVISION=9a0caee4b33c21582897c13cd478190cd974b095 --build-arg SOURCE_MANIFEST_SHA256=6a1a80ef59c88fdff191ea4f394b52a20e7bfb997898025b784123652f74da5f web > prog/.cache/plan0063/K20-build.log 2>&1'
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && docker compose --project-directory prog -p takeroom -f prog/compose.yaml -f prog/compose.demo.yaml up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 50 web > prog/.cache/plan0063/K20-recreate.log 2>&1'
```
The tag step first checked any existing rollback tag and would refuse a mismatch. Source/metadata capture and read-only HTTP verification used inline Python through the same direct SSH. Exact verification body preserved in `.cache/plan0063/K20-verify.py` (the executed inline body, not a second smoke invocation). It uses only stdlib metadata/HTTP processing and docker inspect/exec cat; no Node/pnpm on host.

## Evidence on local

- `.cache/plan0063/K20-before.json`: IDs/images/mounts, source digest, HEAD and dirty paths.
- `.cache/plan0063/K20-source-manifest.json`: source583 per-file hashes.
- `.cache/plan0063/K20-build.log`, `K20-recreate.log`: exact build and health output.
- `.cache/plan0063/K20-after.json`: final IDs/images/mounts, source/env invariants and ten HTTP/MIME/hash results.
- `.cache/plan0063/K20-verify.py`: executed read-only verifier body.

## Rollback recipe (not executed)

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && docker tag takeroom-web:k20-rollback-20261105 takeroom-web:demo && docker compose --project-directory prog -p takeroom -f prog/compose.yaml -f prog/compose.demo.yaml up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 50 web'
```

Task implementation changed only this report and K20 cache artifacts. Coordinator owns status/task completion updates. Final scoped diff check and untracked report whitespace/newline checks PASS.
