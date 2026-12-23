// A chart's tones as text colours: each clears 3:1 on a card in both
// themes. A line, a legend swatch and a lane's mark all draw in these.
export type ChartTone = 'info' | 'success' | 'warning' | 'destructive' | 'muted'

export const CHART_TONE_TEXT: Record<ChartTone, string> = {
  info: 'text-info-text',
  success: 'text-success-text',
  warning: 'text-warning-text',
  destructive: 'text-destructive-text',
  muted: 'text-muted-foreground',
}
