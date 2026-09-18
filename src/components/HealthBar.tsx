import { useMemo, useState } from 'react';
import { Bell } from 'lucide-react';
import type { TokenLibrary } from '../domain/types';
import type { AppCopy } from '../i18n';
import { describeCheckSubject, locateAndHighlight, resolveLocateTarget } from '../lib/checkLocate';
import type { RuleSeverity, VariableSpecCheck } from '../lib/variableSpecRules';
import type { StepId } from '../lib/uiState';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import { Item, ItemContent, ItemDescription, ItemGroup, ItemSeparator, ItemTitle } from '@/components/ui/item';

interface HealthBarProps {
  copy: AppCopy;
  library: TokenLibrary;
  checks: VariableSpecCheck[];
  errors: number;
  warnings: number;
  unsynced: number;
  onJump: (step: StepId) => void;
}

const SEVERITY_RANK: Record<RuleSeverity, number> = { error: 0, warning: 1, review: 2, pass: 3 };
// The real component spec's Tag colors (`--color-status-*`), not shadcn's stock alert-style
// `destructive` — see badge.tsx.
const SEVERITY_BADGE_VARIANT: Record<RuleSeverity, 'danger' | 'warning' | 'info' | 'success'> = {
  error: 'danger',
  warning: 'warning',
  review: 'info',
  pass: 'success'
};
const MAX_ROWS = 8;

function formatCount(count: number, singular: string, plural: string): string {
  return (count === 1 ? singular : plural).replace('{count}', String(count));
}

/**
 * A single bell button standing in for the four pills this used to render. Everything those
 * pills said — and the Spec Gate findings and unsynced panels behind them — lives in the
 * popover instead, opened on demand rather than sitting on the page permanently.
 */
export function HealthBar({ copy, library, checks, errors, warnings, unsynced, onJump }: HealthBarProps) {
  const [open, setOpen] = useState(false);
  const ready = errors === 0;
  const totalIssues = errors + warnings + unsynced;

  const issueChecks = useMemo(
    () =>
      checks
        .filter((check) => check.severity !== 'pass')
        .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]),
    [checks]
  );
  const visibleChecks = issueChecks.slice(0, MAX_ROWS);
  const remaining = issueChecks.length - visibleChecks.length;

  const summaryLine = [
    errors > 0 ? formatCount(errors, copy.healthBar.error, copy.healthBar.errors) : null,
    warnings > 0 ? formatCount(warnings, copy.healthBar.warning, copy.healthBar.warnings) : null,
    unsynced > 0 ? formatCount(unsynced, copy.healthBar.unsyncedOne, copy.healthBar.unsynced) : null
  ]
    .filter((part): part is string => part !== null)
    .join(' · ') || copy.healthBar.allClear;

  function jumpAndClose(step: StepId): void {
    setOpen(false);
    onJump(step);
  }

  function handleLocate(check: VariableSpecCheck): void {
    const target = resolveLocateTarget(check, library);
    setOpen(false);
    onJump('create');
    // Locating scrolls to an element that only exists once the Create step (and its Variables/
    // Styles workspaces) has actually rendered, so it waits a frame past the step switch.
    requestAnimationFrame(() => requestAnimationFrame(() => locateAndHighlight(target)));
  }

  return (
    <div className="health-bar" role="region" aria-label={copy.healthBar.label}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="ghost" size="icon-sm" className="relative" aria-label={copy.healthBar.openMessages}>
            <Bell />
            {totalIssues > 0 ? (
              <Badge
                variant={errors > 0 ? 'destructive' : 'secondary'}
                className="absolute -top-1 -right-1 h-4 min-w-4 justify-center px-1 text-[10px]"
              >
                {totalIssues}
              </Badge>
            ) : null}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 p-0">
          <PopoverHeader className="p-4 pb-3">
            <PopoverTitle>{copy.healthBar.messagesTitle}</PopoverTitle>
            <PopoverDescription>{summaryLine}</PopoverDescription>
          </PopoverHeader>

          {issueChecks.length > 0 ? (
            <ItemGroup className="max-h-72 gap-0.5 overflow-y-auto px-2">
              {visibleChecks.map((check) => {
                // Several rules share one generic title across every variable they flag (`No
                // concrete values in names` × 5), so the subject — the specific variable/style
                // this row is about — replaces the section label as the second line: the
                // section is already the group heading above, but which row is which is not
                // otherwise visible until it's clicked.
                const subject = describeCheckSubject(check, library);
                const subtitle = subject && !check.title.includes(subject) ? subject : check.section;
                const body = (
                  <>
                    <Badge variant={SEVERITY_BADGE_VARIANT[check.severity]} className="shrink-0">
                      {copy.validation.severity[check.severity]}
                    </Badge>
                    <ItemContent className="gap-0">
                      <ItemTitle className="truncate">{check.title}</ItemTitle>
                      <ItemDescription className="line-clamp-1">{subtitle}</ItemDescription>
                    </ItemContent>
                  </>
                );
                return check.automated ? (
                  <Item asChild key={check.id} size="sm" className="hover:bg-accent text-left">
                    <button type="button" onClick={() => handleLocate(check)}>
                      {body}
                    </button>
                  </Item>
                ) : (
                  <Item key={check.id} size="sm">
                    {body}
                  </Item>
                );
              })}
              {remaining > 0 ? (
                <Item asChild size="sm" className="hover:bg-accent text-left">
                  <button type="button" onClick={() => jumpAndClose('preview')}>
                    <ItemContent>
                      <ItemTitle className="text-muted-foreground">
                        {copy.healthBar.moreCount.replace('{count}', String(remaining))} · {copy.healthBar.openSpecGate}
                      </ItemTitle>
                    </ItemContent>
                  </button>
                </Item>
              ) : null}
            </ItemGroup>
          ) : null}

          <ItemSeparator />

          <ItemGroup className="gap-0.5 p-2">
            {unsynced > 0 ? (
              <Item asChild size="sm" className="hover:bg-accent text-left">
                <button type="button" onClick={() => jumpAndClose('create')}>
                  <ItemContent>
                    <ItemTitle>
                      {formatCount(unsynced, copy.healthBar.unsyncedOne, copy.healthBar.unsynced)} — {copy.healthBar.unsyncedAction}
                    </ItemTitle>
                  </ItemContent>
                </button>
              </Item>
            ) : null}
            <Item asChild size="sm" className="hover:bg-accent text-left">
              <button type="button" onClick={() => jumpAndClose(ready ? 'download' : 'preview')}>
                <ItemContent>
                  <ItemTitle className={ready ? 'text-[var(--color-status-success-fg)]' : 'text-destructive'}>
                    {ready ? copy.healthBar.exportReady : formatCount(errors, copy.healthBar.exportBlockedOne, copy.healthBar.exportBlocked)}
                  </ItemTitle>
                </ItemContent>
              </button>
            </Item>
          </ItemGroup>
        </PopoverContent>
      </Popover>
    </div>
  );
}
