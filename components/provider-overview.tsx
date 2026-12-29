import { CarFront, Clock3, Power, Radio } from "lucide-react"
import { STALE_AFTER_MS, type Provider } from "@/lib/operations"

export function ProviderOverview({
  providers,
  age,
}: {
  providers: Provider[]
  age: (provider: Provider) => number
}) {
  const totals = { Available: 0, "On a job": 0, Offline: 0, stale: 0 }
  for (const provider of providers) {
    totals[provider.status] += 1
    if (age(provider) >= STALE_AFTER_MS) totals.stale += 1
  }

  const metrics = [
    { label: "Available", count: totals.Available, tone: "green", icon: Radio },
    {
      label: "In service",
      count: totals["On a job"],
      tone: "blue",
      icon: CarFront,
    },
    { label: "Offline", count: totals.Offline, tone: "muted", icon: Power },
    {
      label: "Stale locations",
      count: totals.stale,
      tone: "amber",
      icon: Clock3,
    },
  ]

  return (
    <section
      className="provider-overview"
      aria-label="Provider status overview"
    >
      <dl className="provider-metrics">
        {metrics.map(({ label, count, tone, icon: Icon }) => (
          <div className="provider-metric" key={label}>
            <span className={`provider-metric-icon ${tone}`} aria-hidden="true">
              <Icon size={18} />
            </span>
            <dt>{label}</dt>
            <dd>{count}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
