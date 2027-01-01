# insights.json is written from insights.ts by //posthog:insights. rules_tofu
# supplies the module below from @posthog, so tofu init fetches nothing from
# git.

module "usage" {
  source = "git::https://github.com/benbirt/posthog.git//dashboard"

  name        = "Intervals usage"
  description = "How intervals.benbirt.io is used. Managed in github.com/benbirt/intervals (posthog/): change it there, not here."
  insights    = jsondecode(file("${path.module}/insights.json"))
}
