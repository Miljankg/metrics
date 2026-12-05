import type { ManifestMetric } from '@metrics/core';
import { InfoIcon } from 'lucide-react';
import { Button } from '@/components/ui/button.tsx';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover.tsx';
import { describeScale, scaleSource } from '../tier.ts';

const LINK =
  'underline decoration-black/20 underline-offset-2 hover:text-foreground dark:decoration-white/25';

/** What a metric means, its tier scale and its sources, behind an info button on the tile. */
export function MetricInfo({ metric }: { metric: ManifestMetric }) {
  const scale = describeScale(metric);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={`About ${metric.name}`}
          className="relative z-10 -mt-1 -mr-1.5 text-muted-foreground hover:text-foreground"
        >
          <InfoIcon aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={`About ${metric.name}`}
        className="w-80 gap-2 p-3 text-[12.5px] text-ink-2"
      >
        <p className="m-0 text-foreground">{metric.description}</p>
        {scale && metric.tiers && (
          <p className="m-0">
            Tiers ({scaleSource(metric)}): {scale}.{' '}
            <a href={metric.tiers.reference.url} target="_blank" rel="noreferrer" className={LINK}>
              Source
            </a>
          </p>
        )}
        {metric.references && (
          <p className="m-0 flex flex-wrap gap-x-2 text-[12px]">
            {metric.references.map((ref) => (
              <a
                key={ref.url + ref.name}
                href={ref.url}
                target="_blank"
                rel="noreferrer"
                className={LINK}
              >
                {ref.framework}: {ref.name}
              </a>
            ))}
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
