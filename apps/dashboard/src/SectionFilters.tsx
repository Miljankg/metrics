import { dimensionIds, type Period } from '@metrics/core';
import { Button } from '@/components/ui/button.tsx';
import type { SiteData } from './data.ts';
import { filterOptions, type KnownValues } from './filter-options.ts';
import { MultiSelect } from './MultiSelect.tsx';
import {
  type Page,
  type PageSection,
  sectionDefault,
  sectionFiltered,
  sectionFilters,
  withoutSection,
  withSectionFilter,
} from './page.ts';
import type { ViewState } from './view-state.ts';

/** Lighter than the controls: says what a row of filters applies to. */
export const SCOPE_LABEL = 'text-xs font-medium whitespace-nowrap text-muted-foreground';

interface SectionFiltersProps {
  section: PageSection;
  page: Page;
  data: SiteData;
  view: ViewState;
  setView: (patch: Partial<ViewState>) => void;
  period: Period;
  known: KnownValues;
}

/**
 * A section's own filters ("This section", 018), shared by the section on the dashboard and the
 * page of one of its metrics (020), so both keep the same selection in the URL.
 */
export function SectionFilters({
  section,
  page,
  data,
  view,
  setView,
  period,
  known,
}: SectionFiltersProps) {
  if (section.menus.length === 0) return null;
  const filters = sectionFilters(view.filters, page, section);
  const options = filterOptions(
    section.metrics.map((m) => ({
      dimensions: dimensionIds(m.dimensions),
      facts: data.facts.get(m.id) ?? [],
    })),
    known,
    filters,
    period,
    section.menus,
  );
  return (
    <fieldset className="m-0 flex flex-wrap items-center gap-2 border-0 p-0">
      <legend className="sr-only">Filters for {section.name}</legend>
      <span aria-hidden="true" className={SCOPE_LABEL}>
        This section
      </span>
      {section.menus.map(({ dimension, label }) => {
        const fallback = sectionDefault(section, dimension);
        return (
          <MultiSelect
            key={dimension}
            label={label}
            options={options[dimension] ?? []}
            selected={filters[dimension] ? [...(filters[dimension] ?? [])] : []}
            allLabel={fallback ? `${fallback.join(', ')} (default)` : undefined}
            hint={
              fallback
                ? `Showing ${fallback.join(', ')} until you pick ${label.toLowerCase()}s.`
                : undefined
            }
            onChange={(next) =>
              setView({ filters: withSectionFilter(view.filters, section, dimension, next) })
            }
          />
        );
      })}
      {sectionFiltered(view.filters, section) && (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Clear ${section.name} filters`}
          onClick={() => setView({ filters: withoutSection(view.filters, section) })}
          className="text-xs font-normal text-ink-2"
        >
          Clear
        </Button>
      )}
    </fieldset>
  );
}
