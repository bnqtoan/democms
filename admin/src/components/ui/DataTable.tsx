import React from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';

interface Column<T> {
  key: keyof T;
  label: string;
  sortable?: boolean;
  render?: (value: any, row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  selectable?: boolean;
  selectedRows?: Set<string>;
  onRowSelect?: (id: string, selected: boolean) => void;
  onSelectAll?: (selected: boolean) => void;
  sortField?: keyof T;
  sortDirection?: 'asc' | 'desc';
  onSort?: (field: keyof T) => void;
  emptyMessage?: string;
  getRowId: (row: T) => string;
}

function DataTable<T>({
  columns,
  data,
  selectable,
  selectedRows = new Set(),
  onRowSelect,
  onSelectAll,
  sortField,
  sortDirection,
  onSort,
  emptyMessage = 'No data available',
  getRowId
}: DataTableProps<T>) {
  const allSelected = data.length > 0 && data.every(row => selectedRows.has(getRowId(row)));
  const someSelected = data.some(row => selectedRows.has(getRowId(row)));

  return (
    <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 md:rounded-lg">
      <table className="min-w-full divide-y divide-gray-300">
        <thead className="bg-gray-50">
          <tr>
            {selectable && (
              <th className="relative px-6 sm:w-12 sm:px-6">
                <input
                  type="checkbox"
                  checked={allSelected}
                  ref={input => {
                    if (input) input.indeterminate = someSelected && !allSelected;
                  }}
                  onChange={(e) => onSelectAll?.(e.target.checked)}
                  className="absolute left-4 top-1/2 -mt-2 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-600"
                />
              </th>
            )}
            {columns.map((column) => (
              <th
                key={String(column.key)}
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                {column.sortable && onSort ? (
                  <button
                    className="group inline-flex items-center"
                    onClick={() => onSort(column.key)}
                  >
                    {column.label}
                    <span className="ml-2 flex-none rounded text-gray-400 group-hover:visible">
                      {sortField === column.key ? (
                        sortDirection === 'desc' ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronUp className="h-4 w-4" />
                        )
                      ) : (
                        <ChevronUp className="h-4 w-4 invisible group-hover:visible" />
                      )}
                    </span>
                  </button>
                ) : (
                  column.label
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length + (selectable ? 1 : 0)}
                className="px-6 py-12 text-center text-gray-500"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row) => {
              const id = getRowId(row);
              const isSelected = selectedRows.has(id);

              return (
                <tr key={id} className={isSelected ? 'bg-gray-50' : undefined}>
                  {selectable && (
                    <td className="relative px-6 sm:w-12 sm:px-6">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) => onRowSelect?.(id, e.target.checked)}
                        className="absolute left-4 top-1/2 -mt-2 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-600"
                      />
                    </td>
                  )}
                  {columns.map((column) => (
                    <td
                      key={String(column.key)}
                      className="px-6 py-4 whitespace-nowrap text-sm text-gray-900"
                    >
                      {column.render
                        ? column.render(row[column.key], row)
                        : String(row[column.key] || '')
                      }
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

export default DataTable;