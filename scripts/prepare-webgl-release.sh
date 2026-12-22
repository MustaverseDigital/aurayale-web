#!/usr/bin/env bash
set -euo pipefail

edition=${1:?Supply exhibition, account, or both}
case "$edition" in
  exhibition) editions=(exhibition); release_paths=(public/ExhibitionBuild) ;;
  account) editions=(account); release_paths=(public/Build webgl-release.json) ;;
  both) editions=(exhibition account); release_paths=(public/ExhibitionBuild public/Build webgl-release.json) ;;
  *) echo "Unknown edition: $edition" >&2; exit 1 ;;
esac

builds_root=
if [[ ${2:-} == --from-builds ]]; then
  builds_root=${3:?Supply the Unity Builds directory}
  for selected in "${editions[@]}"; do
    if [[ "$selected" == exhibition ]]; then
      output="$builds_root/AurayaleExhibition"
    else
      output="$builds_root/AurayaleWeb"
    fi
    if [[ ! -d "$output/Desktop" || ! -d "$output/MobileASTC" ]]; then
      echo "Expected Desktop and MobileASTC under $output" >&2
      exit 1
    fi
  done
fi

corepack pnpm install --frozen-lockfile
for selected in "${editions[@]}"; do
  if [[ "$selected" == exhibition ]]; then
    if [[ -n "$builds_root" ]]; then
      corepack pnpm deploy:exhibition "$builds_root/AurayaleExhibition"
    else
      corepack pnpm build:exhibition
    fi
  elif [[ -n "$builds_root" ]]; then
    corepack pnpm deploy:unity "$builds_root/AurayaleWeb"
  else
    corepack pnpm build:unity
  fi
done

if [[ "$edition" != exhibition ]]; then
  printf '{\n  "accountEnabled": true\n}\n' > webgl-release.json
fi
corepack pnpm test
corepack pnpm typecheck
NEXT_PUBLIC_PRIVY_APP_ID=${NEXT_PUBLIC_PRIVY_APP_ID:-clpispdty00ycl80fpueukbhl} corepack pnpm build
git add -A -- "${release_paths[@]}"
