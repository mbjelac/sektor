#!/usr/bin/env bash
# Move an unnumbered plan from plans/future/ into plans/, giving it the next plan number.
#
#   ready-plan.sh "foo"   -> plans/future/plan_foo.txt  becomes  plans/plan_<NNN>_foo.txt
#
# On success prints the one-line markdown report, e.g. "Moved to [plans/plan_064_foo.txt](...)."
#
# Also accepts "plan_foo", "plan_foo.txt" or a path to the file.
# The name is converted to snake_case, so "Limit number of sektors" finds plan_limit_number_of_sektors.txt.
# Without an exact match, the one future plan whose name contains every word of the given name, in any
# order, is taken, so "replace mandates" finds plan_replace_mandates_with_score.txt.
# Exits non-zero with a message on stderr if the name is missing, no plan or several plans resemble it,
# or the target already exists.

set -euo pipefail

projectRoot="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
plansDirectory="$projectRoot/plans"

planArgument="${*:-}"
if [[ -z "${planArgument// }" ]]; then
  echo "usage: ready-plan.sh <plan name>" >&2
  exit 1
fi

if [[ -f "$planArgument" ]]; then
  sourcePlanFile="$planArgument"
else
  planName="$(basename "$planArgument")"
  planName="${planName%.txt}"
  planName="${planName#plan_}"
  planName="$(printf '%s' "$planName" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9]+/_/g; s/^_+//; s/_+$//')"
  sourcePlanFile="$plansDirectory/future/plan_${planName}.txt"

  # Without an exact match, a plan resembling the name will do: one whose name contains every word
  # of it, in any order, so "replace mandates" finds plan_replace_mandates_with_score.txt.
  if [[ ! -f "$sourcePlanFile" ]]; then
    matchingPlanFiles=()
    for futurePlanFile in "$plansDirectory"/future/plan_*.txt; do
      [[ -f "$futurePlanFile" ]] || continue
      futurePlanName="$(basename "$futurePlanFile" .txt)"
      futurePlanName="${futurePlanName#plan_}"
      containsEveryWord=true
      for planWord in ${planName//_/ }; do
        if [[ "$futurePlanName" != *"$planWord"* ]]; then
          containsEveryWord=false
          break
        fi
      done
      if [[ "$containsEveryWord" == true ]]; then
        matchingPlanFiles+=("$futurePlanFile")
      fi
    done

    if [[ ${#matchingPlanFiles[@]} -eq 1 ]]; then
      sourcePlanFile="${matchingPlanFiles[0]}"
    elif [[ ${#matchingPlanFiles[@]} -gt 1 ]]; then
      echo "several plans resemble \"$planArgument\":" >&2
      for matchingPlanFile in "${matchingPlanFiles[@]}"; do
        echo "  ${matchingPlanFile#"$projectRoot"/}" >&2
      done
      exit 1
    fi
  fi
fi

if [[ ! -f "$sourcePlanFile" ]]; then
  echo "no plan resembling \"$planArgument\" in plans/future" >&2
  exit 1
fi

planName="$(basename "$sourcePlanFile")"
planName="${planName%.txt}"
planName="${planName#plan_}"

mkdir -p "$plansDirectory"

previousPlanFile="$(ls "$plansDirectory" 2>/dev/null | grep -E '^plan_[0-9]{3}_.*\.txt$' | sort | tail -1)"

if [[ -n "$previousPlanFile" ]]; then
  highestPlanNumber=$((10#${previousPlanFile:5:3}))
else
  highestPlanNumber=0
fi
nextPlanNumber="$(printf '%03d' $((highestPlanNumber + 1)))"

planFile="$plansDirectory/plan_${nextPlanNumber}_${planName}.txt"

if [[ -e "$planFile" ]]; then
  echo "refusing to overwrite existing $planFile" >&2
  exit 1
fi

mv "$sourcePlanFile" "$planFile"

relativePlanFile="${planFile#"$projectRoot"/}"
echo "Moved to [$relativePlanFile]($relativePlanFile)."
