import { useReactTable } from "@tanstack/react-table";

export function Table() {
  const table = useReactTable({ columns: [], data: [] });

  return <span>{table.getRowModel().rows.length}</span>;
}
