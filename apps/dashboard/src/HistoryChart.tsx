import type { ManifestMetric, SeriesPoint, TimeGrain } from '@metrics/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { useEffect, useRef, useState } from 'react';
import { type ChartColors, historyOption } from './history.ts';

// Only the parts used are registered (tree-shaken); this module is lazy-loaded with the panel.
echarts.use([LineChart, GridComponent, TooltipComponent, SVGRenderer]);

function readColors(): ChartColors {
  const css = getComputedStyle(document.documentElement);
  const token = (name: string, fallback: string) =>
    css.getPropertyValue(`--${name}`).trim() || fallback;
  return {
    accent: token('primary', '#2a78d6'),
    surface: token('card', '#ffffff'),
    grid: token('grid', '#e8e7e1'),
    muted: token('muted-foreground', '#6b6a65'),
    ink: token('foreground', '#0b0b0b'),
  };
}

/** Re-reads the colour tokens when the OS switches between light and dark. */
function useColors(): ChartColors {
  const [colors, setColors] = useState(readColors);
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!query) return;
    const onChange = () => setColors(readColors());
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return colors;
}

interface HistoryChartProps {
  points: readonly SeriesPoint[];
  metric: ManifestMetric;
  grain: TimeGrain;
  label: string;
}

export default function HistoryChart({ points, metric, grain, label }: HistoryChartProps) {
  const ref = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const colors = useColors();

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const instance = echarts.init(element, null, { renderer: 'svg' });
    chart.current = instance;
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => instance.resize());
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      instance.dispose();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    chart.current?.setOption(historyOption(points, metric, grain, colors), true);
  }, [points, metric, grain, colors]);

  return <div ref={ref} role="img" aria-label={label} className="h-64 w-full" />;
}
