#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: scripts/release-webgl-local.sh <exhibition|account|both> [options]

  --unity-ref REF      Build a committed Unity ref (default: latest origin/master).
  --web-ref REF        Include committed website changes on top of current origin/main.
  --from-builds DIR    Import finished Unity pairs from a Builds directory instead.
  --github-user USER  Use this signed-in GitHub account for this release.
  --help              Show this help.

The release uses isolated checkouts and opens a PR against aurayale-web/main.
EOF
}

fail() {
  printf '%s\n' "$*" >&2
  exit 1
}

if [[ ${1:-} == --help || ${1:-} == -h ]]; then
  usage
  exit 0
fi

edition=${1:-}
case "$edition" in
  exhibition|account|both) shift ;;
  *) usage >&2; exit 1 ;;
esac
unity_ref=
web_ref=
builds_root=
github_user=
while (( $# > 0 )); do
  case "$1" in
    --unity-ref|--web-ref|--from-builds|--github-user)
      [[ -n ${2:-} && $2 != --* ]] || fail "Missing value for $1"
      case "$1" in
        --unity-ref) unity_ref=$2 ;;
        --web-ref) web_ref=$2 ;;
        --from-builds) builds_root=$2 ;;
        --github-user) github_user=$2 ;;
      esac
      shift 2
      ;;
    *) fail "Unknown option: $1" ;;
  esac
done
[[ -z "$builds_root" || -z "$unity_ref" ]] || fail "Choose either --unity-ref or --from-builds."
if [[ -n "$builds_root" ]]; then
  builds_root=$(cd -- "$builds_root" && pwd -P)
fi

for program in git gh corepack; do
  command -v "$program" >/dev/null || fail "Install $program first."
done
script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
web_root=$(git -C "$script_dir" rev-parse --show-toplevel)
web_repo=MustaverseDigital/aurayale-web
github_repo="github.com/$web_repo"
web_url="https://github.com/$web_repo.git"
release_token=
if [[ -n "$github_user" ]]; then
  release_token=$(GH_TOKEN= GITHUB_TOKEN= gh auth token --hostname github.com --user "$github_user") ||
    fail "Sign in as @$github_user with gh auth login first."
  [[ -n "$release_token" ]] || fail "Sign in as @$github_user with gh auth login first."
fi

with_release_auth() {
  if [[ -n "$release_token" ]]; then
    GH_TOKEN="$release_token" "$@"
  else
    "$@"
  fi
}

identity=$(with_release_auth gh api user --hostname github.com --jq '"\(.id) \(.login)"')
read -r user_id user_login <<< "$identity"
permission=$(with_release_auth gh repo view "$github_repo" --json viewerPermission --jq .viewerPermission)
case "$permission" in
  ADMIN|MAINTAIN|WRITE) ;;
  *) fail "@$user_login has ${permission:-no} access to $web_repo. Use --github-user USER with a signed-in account that has write access." ;;
esac
printf 'GitHub release account: @%s (%s)\n' "$user_login" "$permission"

git -C "$web_root" fetch "$web_url" refs/heads/main
web_base=$(git -C "$web_root" rev-parse FETCH_HEAD)
web_sha=$web_base
if [[ -n "$web_ref" ]]; then
  web_sha=$(git -C "$web_root" rev-parse --verify --end-of-options "$web_ref^{commit}")
  git -C "$web_root" merge-base --is-ancestor "$web_base" "$web_sha" ||
    fail "The website ref must include current main. Rebase it before releasing."
fi

work_dir=$(mktemp -d "${TMPDIR:-/tmp}/aurayale-webgl.XXXXXX")
web_checkout="$work_dir/aurayale-web"
printf 'Release workspace: %s\n' "$work_dir"
git -C "$web_root" worktree add --detach "$web_checkout" "$web_sha"

prepare_args=("$edition")
if [[ -n "$builds_root" ]]; then
  prepare_args+=(--from-builds "$builds_root")
  unity_source="Imported existing Unity outputs."
else
  unity_root=$(cd -- "$web_root/../gemfi-gaming" && pwd -P)
  if [[ -z "$unity_ref" ]]; then
    git -C "$unity_root" fetch origin refs/heads/master
    unity_ref=FETCH_HEAD
  fi
  unity_sha=$(git -C "$unity_root" rev-parse --verify --end-of-options "$unity_ref^{commit}")
  unity_checkout="$work_dir/gemfi-gaming"
  git clone --quiet --shared --no-checkout "$unity_root" "$unity_checkout"
  git -C "$unity_checkout" checkout --quiet --detach "$unity_sha"
  deal_root=$(git -C "$unity_root/Assets/DEAL" rev-parse --show-toplevel 2>/dev/null || true)
  submodule_args=(--init --recursive)
  if [[ "$deal_root" == "$unity_root/Assets/DEAL" ]]; then
    submodule_args+=(--reference "$deal_root")
  fi
  git -C "$unity_checkout" submodule update "${submodule_args[@]}"
  printf -v unity_source 'Unity source: `%s`.' "$unity_sha"
fi

cd -- "$web_checkout"
bash "$script_dir/prepare-webgl-release.sh" "${prepare_args[@]}"
if git diff --cached --quiet && [[ "$web_sha" == "$web_base" ]]; then
  echo "No WebGL release files changed."
  exit 0
fi

branch="release/webgl-$edition-$(date -u +%Y%m%dT%H%M%S)-${work_dir##*.}"
title="Release WebGL $edition"
git switch -c "$branch"
if ! git diff --cached --quiet; then
  git -c user.name="$user_login" -c user.email="$user_id+$user_login@users.noreply.github.com" commit -m "$title"
fi

body="$work_dir/pull-request.md"
{
  printf '%s\n\n' "$unity_source"
  printf 'Local verification passed the texture audit, website tests, type check, and production build.\n\n'
  printf 'After merge, Vercel deploys `main` and Actions verifies the live version manifests and mobile archives.\n'
} > "$body"

printf 'Pushing %s from %s\n' "$branch" "$web_checkout"
with_release_auth git -c credential.helper= -c 'credential.helper=!gh auth git-credential' \
  push "$web_url" "HEAD:refs/heads/$branch"
with_release_auth gh pr create --repo "$github_repo" --base main --head "$branch" --title "$title" --body-file "$body"
