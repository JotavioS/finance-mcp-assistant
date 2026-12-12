import { RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DEFAULT_FILTERS, FILTER_OPTIONS, type ChatFilters } from "@/lib/finance/assistant";
import { CATEGORY_LABELS, PERIOD_IDS, resolvePeriod } from "@/lib/finance/calc";

const PERIOD_OPTIONS = PERIOD_IDS.map((id) => ({ value: id, label: resolvePeriod(id).label }));
const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABELS)
  .map(([id, label]) => ({ value: id, label }))
  .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));

export function isDefaultFilters(filters: ChatFilters): boolean {
  return (
    filters.period === DEFAULT_FILTERS.period &&
    filters.account === DEFAULT_FILTERS.account &&
    filters.category === DEFAULT_FILTERS.category
  );
}

export function FiltersPanel({
  idPrefix,
  filters,
  onChange,
}: {
  /** Diferencia os ids quando o painel aparece na lateral e na gaveta do celular. */
  idPrefix: string;
  filters: ChatFilters;
  onChange: (next: ChatFilters) => void;
}) {
  const field = (name: string) => `${idPrefix}-${name}`;
  return (
    <div className="grid gap-4">
      <div className="grid gap-1.5">
        <Label htmlFor={field("periodo")}>Período</Label>
        <Select
          value={filters.period}
          onValueChange={(value) => onChange({ ...filters, period: value as ChatFilters["period"] })}
        >
          <SelectTrigger id={field("periodo")} className="h-auto min-h-9 whitespace-normal bg-card text-left [&>span]:line-clamp-2">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PERIOD_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={field("conta")}>Conta</Label>
        <Select
          value={filters.account}
          onValueChange={(value) => onChange({ ...filters, account: value as ChatFilters["account"] })}
        >
          <SelectTrigger id={field("conta")} className="bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas as contas</SelectItem>
            {FILTER_OPTIONS.accounts.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={field("categoria")}>Categoria</Label>
        <Select
          value={filters.category}
          onValueChange={(value) => onChange({ ...filters, category: value as ChatFilters["category"] })}
        >
          <SelectTrigger id={field("categoria")} className="h-auto min-h-9 whitespace-normal bg-card text-left [&>span]:line-clamp-2">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas as categorias</SelectItem>
            {CATEGORY_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button
        variant="outline"
        size="sm"
        disabled={isDefaultFilters(filters)}
        onClick={() => onChange(DEFAULT_FILTERS)}
      >
        <RotateCcw aria-hidden="true" />
        Limpar filtros
      </Button>
      <p className="text-xs text-muted-foreground">
        Os filtros valem para as próximas perguntas sobre transações, gastos e padrões. Um período
        escrito na pergunta, como "em outubro", tem prioridade.
      </p>
    </div>
  );
}