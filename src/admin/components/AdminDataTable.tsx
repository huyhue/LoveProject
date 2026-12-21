import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import { AdminTableSkeleton } from './AdminSkeleton';

export interface AdminColumn<T> {
  id: string;
  header: string;
  align?: 'left' | 'right';
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
  widthClass?: string;
}

export interface AdminDataTableProps<T> {
  readonly rows: readonly T[];
  readonly columns: ReadonlyArray<AdminColumn<T>>;
  readonly getRowId: (row: T) => string;
  readonly loading?: boolean;
  readonly emptyTitle?: string;
  readonly emptyDescription?: string;
  readonly emptyAction?: React.ReactNode;
  readonly selectable?: boolean;
  readonly selectedIds?: ReadonlySet<string>;
  readonly onChangeSelectedIds?: (next: Set<string>) => void;
  readonly renderBulkActions?: (selectedCount: number, clearSelection: () => void) => React.ReactNode;
  readonly onRowClick?: (row: T) => void;
  readonly page?: number;
  readonly pageSize?: number;
  readonly total?: number;
  readonly onPageChange?: (nextPage: number) => void;
}

export function AdminDataTable<T>({
  rows,
  columns,
  getRowId,
  loading = false,
  emptyTitle = 'Chưa có dữ liệu',
  emptyDescription = 'Thử thay đổi bộ lọc hoặc tải lại dữ liệu.',
  emptyAction,
  selectable = false,
  selectedIds,
  onChangeSelectedIds,
  renderBulkActions,
  onRowClick,
  page = 1,
  pageSize = 20,
  total,
  onPageChange,
}: AdminDataTableProps<T>) {
  const [sortColId, setSortColId] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const sortedRows = useMemo(() => {
    if (!sortColId) return rows;
    const col = columns.find((c) => c.id === sortColId);
    if (!col?.sortValue) return rows;
    const getter = col.sortValue;
    return [...rows].sort((a, b) => {
      const av = getter(a);
      const bv = getter(b);
      if (av === bv) return 0;
      const cmp = av < bv ? -1 : 1;
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [rows, columns, sortColId, sortDir]);

  const toggleSort = (colId: string) => {
    if (sortColId === colId) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColId(colId);
      setSortDir('asc');
    }
  };

  if (loading) {
    return <AdminTableSkeleton rows={6} cols={columns.length} />;
  }

  if (rows.length === 0) {
    return (
      <div className="glass-card flex flex-col items-center justify-center rounded-card border border-white/10 px-6 py-12 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5 text-on-surface-variant">
          <Inbox className="h-6 w-6" />
        </div>
        <h4 className="mt-3 text-sm font-semibold text-tertiary">{emptyTitle}</h4>
        <p className="mt-1 max-w-sm text-xs text-on-surface-variant">{emptyDescription}</p>
        {emptyAction && <div className="mt-4">{emptyAction}</div>}
      </div>
    );
  }

  const allSelected =
    selectable &&
    selectedIds &&
    sortedRows.length > 0 &&
    sortedRows.every((r) => selectedIds.has(getRowId(r)));

  const toggleAll = () => {
    if (!selectable || !onChangeSelectedIds) return;
    if (allSelected) {
      onChangeSelectedIds(new Set());
    } else {
      onChangeSelectedIds(new Set(sortedRows.map((r) => getRowId(r))));
    }
  };

  const toggleOne = (id: string) => {
    if (!selectable || !onChangeSelectedIds || !selectedIds) return;
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    onChangeSelectedIds(next);
  };

  const totalCount = total ?? rows.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const selectedCount = selectedIds?.size ?? 0;

  return (
    <div className="space-y-2.5">
      {selectable && selectedCount > 0 && renderBulkActions && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/35 bg-primary/15 px-4 py-2.5 text-xs text-tertiary">
          <span className="font-medium">
            Đã chọn <strong className="text-primary">{selectedCount}</strong> mục
          </span>
          <div className="flex items-center gap-2">
            {renderBulkActions(selectedCount, () => onChangeSelectedIds?.(new Set()))}
          </div>
        </div>
      )}

      <div className="glass-card overflow-hidden rounded-card border border-white/10">
        <div className="max-h-[62vh] overflow-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-white/10 bg-[#221218]/95 text-[11px] uppercase tracking-wider text-on-surface-variant backdrop-blur-md">
              <tr>
                {selectable && (
                  <th className="w-10 px-3 py-3">
                    <input
                      type="checkbox"
                      aria-label="Chọn tất cả dòng"
                      checked={Boolean(allSelected)}
                      onChange={toggleAll}
                      className="h-3.5 w-3.5 rounded border-white/25 bg-black/40 accent-primary"
                    />
                  </th>
                )}
                {columns.map((col) => {
                  const isSorted = sortColId === col.id;
                  return (
                    <th
                      key={col.id}
                      className={`px-3.5 py-3 font-semibold ${
                        col.align === 'right' ? 'text-right' : 'text-left'
                      } ${col.widthClass ?? ''}`}
                    >
                      {col.sortable && col.sortValue ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(col.id)}
                          className="inline-flex items-center gap-1 hover:text-tertiary"
                        >
                          <span>{col.header}</span>
                          {isSorted ? (
                            sortDir === 'asc' ? (
                              <ArrowUp className="h-3 w-3 text-primary" />
                            ) : (
                              <ArrowDown className="h-3 w-3 text-primary" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3 w-3 opacity-50" />
                          )}
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {sortedRows.map((row) => {
                const rowId = getRowId(row);
                const isSelected = Boolean(selectedIds?.has(rowId));
                return (
                  <tr
                    key={rowId}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={`transition ${
                      onRowClick ? 'cursor-pointer hover:bg-white/[0.04]' : 'hover:bg-white/[0.02]'
                    } ${isSelected ? 'bg-primary/10' : ''}`}
                  >
                    {selectable && (
                      <td
                        className="px-3 py-3"
                        onClick={(e) => {
                          e.stopPropagation();
                        }}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Chọn dòng ${rowId}`}
                          checked={isSelected}
                          onChange={() => toggleOne(rowId)}
                          className="h-3.5 w-3.5 rounded border-white/25 bg-black/40 accent-primary"
                        />
                      </td>
                    )}
                    {columns.map((col) => (
                      <td
                        key={col.id}
                        className={`px-3.5 py-3 ${
                          col.align === 'right' ? 'text-right' : 'text-left'
                        }`}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {onPageChange && (
          <div className="flex items-center justify-between border-t border-white/10 bg-black/20 px-4 py-2.5 text-[11px] text-on-surface-variant">
            <span>
              Trang <strong className="text-tertiary">{page}</strong> / {totalPages} · Tổng{' '}
              <strong className="text-tertiary">{totalCount}</strong> bản ghi
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
                aria-label="Trang trước"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-tertiary hover:bg-white/10 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
                aria-label="Trang sau"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-tertiary hover:bg-white/10 disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
