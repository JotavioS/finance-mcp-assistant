import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Block } from "@/lib/finance/assistant";
import { cn } from "@/lib/utils";

const toneClass = {
  positive: "border-success/30 bg-success-soft text-success",
  debt: "border-debt/30 bg-debt-soft text-debt",
  neutral: "border-border bg-muted/60 text-foreground",
} as const;

export function ReplyBlocks({ blocks }: { blocks: readonly Block[] }) {
  return (
    <>
      {blocks.map((block, index) => {
        switch (block.type) {
          case "stats":
            return (
              <dl key={index} className="grid gap-2 sm:grid-cols-3">
                {block.items.map((item) => (
                  <div
                    key={item.label}
                    className={cn("rounded-xl border px-3 py-2.5", toneClass[item.tone ?? "neutral"])}
                  >
                    <dt className="text-xs font-medium text-muted-foreground">{item.label}</dt>
                    <dd className="mt-0.5 font-mono text-lg font-medium tabular-nums">{item.value}</dd>
                    {item.hint ? <p className="text-xs text-muted-foreground">{item.hint}</p> : null}
                  </div>
                ))}
              </dl>
            );
          case "table":
            return (
              <div key={index} className="overflow-x-auto rounded-xl border bg-card">
                <Table>
                  <TableCaption className="mt-0 caption-top border-b bg-muted/50 px-3 py-2 text-left text-xs font-semibold text-foreground">
                    {block.caption}
                  </TableCaption>
                  <TableHeader>
                    <TableRow>
                      {block.columns.map((column) => (
                        <TableHead
                          key={column.header}
                          className={cn(
                            "h-9 whitespace-nowrap text-xs",
                            column.align === "right" && "text-right",
                          )}
                        >
                          {column.header}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {block.rows.map((row, rowIndex) => (
                      <TableRow key={rowIndex}>
                        {row.map((cell, cellIndex) => {
                          const right = block.columns[cellIndex]?.align === "right";
                          return (
                            <TableCell
                              key={cellIndex}
                              className={cn(
                                "whitespace-nowrap py-2 text-sm",
                                right && "text-right font-mono tabular-nums",
                                cell === "Pendente" && "font-medium text-debt",
                              )}
                            >
                              {cell}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                  {block.footer ? (
                    <TableFooter>
                      <TableRow>
                        {block.footer.map((cell, cellIndex) => (
                          <TableCell
                            key={cellIndex}
                            className={cn(
                              "whitespace-nowrap py-2 text-sm font-semibold",
                              block.columns[cellIndex]?.align === "right" &&
                                "text-right font-mono tabular-nums",
                            )}
                          >
                            {cell}
                          </TableCell>
                        ))}
                      </TableRow>
                    </TableFooter>
                  ) : null}
                </Table>
              </div>
            );
          case "patterns":
            return (
              <ol key={index} className="grid gap-2">
                {block.items.map((item) => (
                  <li key={item.title} className="rounded-xl border bg-card px-3.5 py-3">
                    <h3 className="text-sm font-bold text-primary">{item.title}</h3>
                    <p className="mt-1 text-sm">{item.finding}</p>
                    <dl className="mt-2 grid gap-1 text-xs text-muted-foreground">
                      <div>
                        <dt className="inline font-semibold">Regra: </dt>
                        <dd className="inline font-mono">{item.formula}</dd>
                      </div>
                      <div>
                        <dt className="inline font-semibold">Período: </dt>
                        <dd className="inline">{item.scope}</dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ol>
            );
          case "list":
            return (
              <div key={index} className="rounded-xl border bg-card px-3.5 py-3">
                <p className="text-xs font-semibold text-muted-foreground">{block.title}</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm">
                  {block.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            );
        }
      })}
    </>
  );
}