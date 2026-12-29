"use client"

import { Button } from "@/components/ui/button"

export default function AppError({ reset }: { reset: () => void }) {
  return (
    <main className="screen-state">
      <h1>Something went wrong</h1>
      <Button onClick={reset}>Try again</Button>
    </main>
  )
}
