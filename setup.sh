#!/bin/bash
set -eu
cd "$(dirname "$0")"
account=$(gh api user --jq '.login')
id=$(gh api user --jq '.id')
if [ "$account" != moinulhassan95 ]; then echo "Unexpected account $account. Check gh auth status."; exit 1; fi
email="$id+$account@users.noreply.github.com"
name='Muhammad Moin Ul Hassan'
if [ ! -d .git ]; then git init -b main; fi
git config --local user.name "$name"
git config --local user.email "$email"
for role in GIT_AUTHOR_IDENT GIT_COMMITTER_IDENT; do
  identity=$(git var "$role")
  echo "$identity"
  case "$identity" in
    "$name <$email> "*) ;;
    *) echo 'Unexpected Git identity. Check overrides.'; exit 1;;
  esac
done
npm ci
npm test
npm run build
