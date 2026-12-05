import { LineChart, ScatterChart } from 'echarts/charts';
import {
  GridComponent,
  MarkAreaComponent,
  MarkLineComponent,
  TooltipComponent,
} from 'echarts/components';
import * as echarts from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { useEffect, useRef, useState } from 'react';
import type { PageColors } from './page-charts.ts';
import { onSchemeChange } from './theme.ts';

// The charts of a metric's page (020); lazy-loaded with the page. Only the parts used are registered.
echarts.use([
  LineChart,
  ScatterChart,
  GridComponent,
  TooltipComponent,
  MarkAreaComponent,
  MarkLineComponent,
  SVGRenderer,
]);

function readColors(): PageColors {
  const css = getComputedStyle(document.documentElement);
  const token = (name: string, fallback: string) =>
    css.getPropertyValue(`--${name}`).trim() || fallback;
  return {
    accent: token('primary', '#2a78d6'),
    surface: token('card', '#ffffff'),
    grid: token('grid', '#e8e7e1'),
    muted: token('muted-foreground', '#6b6a65'),
    ink: token('foreground', '#0b0b0b'),
    status: {
      good: token('color-status-good', '#0ca30c'),
      warn: token('color-status-warn', '#fab219'),
      critical: token('color-status-critical', '#d03b3b'),
    },
  };
}

interface EChartProps {
  /** Builds the option from the page's colour tokens (re-read when the scheme changes). */
  option: (colors: PageColors) => object;
  label: string;
  className?: string;
  /** Called with the data index of a clicked mark. */
  onClick?: (index: number) => void;
}

/** One ECharts chart drawn as SVG, resized with its box and recoloured with the page's scheme. */
export default function EChart({ option, label, className = 'h-72', onClick }: EChartProps) {
  const ref = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const [colors, setColors] = useState(readColors);
  useEffect(() => onSchemeChange(() => setColors(readColors())), []);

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
    chart.current?.setOption(option(colors) as echarts.EChartsCoreOption, true);
  }, [option, colors]);

  useEffect(() => {
    const instance = chart.current;
    if (!instance || !onClick) return;
    const handler = (params: unknown) => {
      const index = (params as { dataIndex?: number }).dataIndex;
      if (index !== undefined) onClick(index);
    };
    instance.on('click', handler);
    return () => {
      instance.off('click', handler);
    };
  }, [onClick]);

  return <div ref={ref} role="img" aria-label={label} className={`w-full ${className}`} />;
}
