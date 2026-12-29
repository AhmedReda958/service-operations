import { Route } from "lucide-react"

export function RelayBrand() {
  return (
    <span className="brand">
      <span className="brand-icon">
        <Route size={19} />
      </span>
      Relay<span className="brand-dot">.</span>
    </span>
  )
}
