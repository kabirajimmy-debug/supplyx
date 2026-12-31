"use client"

import { Component, type ReactNode } from "react"
import { AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  mounted: boolean
}

/**
 * Wrap any data-fetching page section in this (per the performance budget:
 * "ErrorBoundary on major page blocks") so one broken widget doesn't take
 * down the whole dashboard shell.
 *
 * Also doubles as the app's client-only gate: every data-fetching child here
 * uses apiFetch() with a relative URL ("/api/v1/x"), which only resolves in
 * a browser — Node's fetch has no implicit origin during server rendering.
 * componentDidMount only ever runs after the browser has committed this
 * component to the DOM, so children are never rendered (and never call
 * apiFetch) during SSR; they mount for the first time client-side right
 * after hydration, where the enclosing <Suspense fallback> takes over
 * exactly as it would for a slow-but-working fetch.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, mounted: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error: Error) {
    console.error(error)
  }

  componentDidMount() {
    this.setState({ mounted: true })
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-8 text-center">
            <AlertTriangle className="size-6 text-danger" strokeWidth={1.5} />
            <p className="text-sm text-ink-muted">This section failed to load.</p>
            <Button size="sm" variant="outline" onClick={() => this.setState({ hasError: false })}>
              Retry
            </Button>
          </div>
        )
      )
    }

    if (!this.state.mounted) {
      return null
    }

    return this.props.children
  }
}
