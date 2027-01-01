import { Download } from "lucide-react";

import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/menu";
import type { ResourceAnnotation } from "~/utils/annotations";
import { buildInventoryRows, toCsv, toJson } from "~/utils/machine-export";
import type { PopulatedNode } from "~/utils/node-info";
import toast from "~/utils/toast";

interface ExportMenuProps {
  nodes: PopulatedNode[];
  annotations: Record<string, ResourceAnnotation>;
}

export default function ExportMenu({ nodes, annotations }: ExportMenuProps) {
  function download(format: "csv" | "json") {
    const rows = buildInventoryRows(nodes, annotations);
    const content = format === "csv" ? toCsv(rows) : toJson(rows);
    const blob = new Blob([content], {
      type: format === "csv" ? "text/csv;charset=utf-8" : "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = `headplane-machines-${new Date().toISOString().slice(0, 10)}.${format}`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
    toast(
      `Exported ${rows.length} ${rows.length === 1 ? "machine" : "machines"} as ${format.toUpperCase()}`,
    );
  }

  return (
    <Menu>
      <MenuTrigger className="border-line bg-surface hover:bg-subtle dark:border-line-strong dark:bg-raised/50 dark:hover:bg-hover h-8 gap-x-1.5 rounded-md border px-3 text-sm font-medium">
        <Download className="h-4 w-4" />
        Export
      </MenuTrigger>
      <MenuContent align="end">
        <MenuItem onClick={() => download("csv")}>Export CSV</MenuItem>
        <MenuItem onClick={() => download("json")}>Export JSON</MenuItem>
      </MenuContent>
    </Menu>
  );
}
