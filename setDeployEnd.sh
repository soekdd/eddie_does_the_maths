#!/usr/bin/env bash
# Richtet den SSH-Zugang für den Deploy-Job in build.yml ein.
set -euo pipefail
umask 077

repo=soekdd/eddie_does_the_maths
host=soek.de
dest=/var/www/soek.de/eddie/math
key="$HOME/.ssh/eddie_does_the_maths_production"
gh_target=(--repo "$repo" --env production)

# Dieselbe Priorität wie vars.DEPLOY_PORT im production-Job.
port=$(gh variable list "${gh_target[@]}" --json name,value --jq '.[] | select(.name == "DEPLOY_PORT") | .value')
if [[ -z "$port" ]]; then
  port=$(gh variable list --repo "$repo" --json name,value --jq '.[] | select(.name == "DEPLOY_PORT") | .value')
fi
port=${port:-22}
[[ "$port" =~ ^[1-9][0-9]{0,4}$ && "$port" -le 65535 ]] || { echo "Ungültiger DEPLOY_PORT" >&2; exit 1; }
gh secret list "${gh_target[@]}" >/dev/null

tmp=$(mktemp -d "$HOME/.ssh/.eddie-math.XXXXXXXX")
trap 'rm -rf -- "$tmp"' EXIT
lookup=$host
if [[ "$port" != 22 ]]; then lookup="[$host]:$port"; fi
ssh-keygen -F "$lookup" -f "$HOME/.ssh/known_hosts" | sed '/^#/d' > "$tmp/known_hosts"
[[ -s "$tmp/known_hosts" ]] || { echo "Vertrauenswürdiger Hostschlüssel für $lookup fehlt." >&2; exit 1; }

ssh_opts=(-p "$port" -o BatchMode=yes -o StrictHostKeyChecking=yes -o "UserKnownHostsFile=$tmp/known_hosts" -o GlobalKnownHostsFile=/dev/null)
admin=(ssh "${ssh_opts[@]}" "$host")
deploy_user=$("${admin[@]}" 'command -v flock >/dev/null && test -x /usr/bin/rrsync && id -un')

if [[ ! -f "$key" ]]; then
  ssh-keygen -q -t ed25519 -N '' -C "$repo production" -f "$tmp/key"
  ln "$tmp/key" "$key"
fi
public_key=$(ssh-keygen -y -P '' -f "$key" | awk '{print $1, $2}')

# OpenSSH führt nur den festen mkdir-Aufruf oder den eingeschränkten rsync-Empfänger aus.
forced="case \"\$SSH_ORIGINAL_COMMAND\" in 'mkdir -p $dest') exec mkdir -p '$dest' ;; *) exec /usr/bin/rrsync -wo -no-del -munge -absolute '$dest' ;; esac"
forced=${forced//\"/\\\"}
printf 'restrict,command="%s" %s %s production\n' "$forced" "$public_key" "$repo" |
  "${admin[@]}" 'set -eu
    umask 077
    mkdir -p ~/.ssh
    cd ~/.ssh
    touch authorized_keys
    exec 3>>authorized_keys
    flock -x 3
    IFS= read -r entry
    if ! grep -Fxq -- "$entry" authorized_keys; then printf "\n%s\n" "$entry" >&3; fi'

# Mit genau der Identität des Runners prüfen, bevor GitHub die Secrets erhält.
deploy_ssh=(ssh -F /dev/null "${ssh_opts[@]}" -o IdentitiesOnly=yes -o IdentityAgent=none -i "$key")
"${deploy_ssh[@]}" "$deploy_user@$host" "mkdir -p $dest"
mkdir "$tmp/empty"
printf 'exec ' > "$tmp/rsync-ssh"
printf '%q ' "${deploy_ssh[@]}" >> "$tmp/rsync-ssh"
printf '"$@"\n' >> "$tmp/rsync-ssh"
rsync -nrlt --checksum -e "bash '$tmp/rsync-ssh'" "$tmp/empty/" "$deploy_user@$host:$dest/"

gh secret set DEPLOY_KNOWN_HOSTS "${gh_target[@]}" < "$tmp/known_hosts"
printf '%s' "$deploy_user" | gh secret set DEPLOY_USER "${gh_target[@]}"
gh secret set DEPLOY_SSH_KEY "${gh_target[@]}" < "$key"
echo "SSH-Zugang geprüft und drei production-Secrets für $repo gesetzt."
