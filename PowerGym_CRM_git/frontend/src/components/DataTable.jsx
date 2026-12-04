import React, { useState, useEffect } from 'react';

export default function DataTable({
  columns,
  fetchFn,
  searchPlaceholder = 'Пошук...',
  refreshKey = 0,
}) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [page, setPage] = useState(1);
  const [perPage] = useState(10);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('');
  const [sortOrder, setSortOrder] = useState('asc');
  const [totalPages, setTotalPages] = useState(1);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        per_page: perPage,
        search,
        sort_by: sortBy,
        sort_order: sortOrder,
      };
      const response = await fetchFn(params);

      if (response.data && response.data.items) {
        setData(response.data.items);
        setTotalPages(response.data.total_pages || response.data.pages || 1);
      } else if (Array.isArray(response.data)) {
        setData(response.data);
        setTotalPages(1);
      } else {
        setData([]);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Помилка завантаження даних');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [page, search, sortBy, sortOrder, refreshKey]);

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
    setPage(1);
  };

  return (
    <div className="w-full glass-panel border border-emerald-950 rounded-2xl p-6 shadow-emeraldSoft text-white">
      <div className="mb-4">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={searchPlaceholder}
          className="w-full max-w-xs bg-[#070B08] border border-emerald-950 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#00E676] transition-colors"
        />
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs rounded-xl p-3 mb-4 text-center">
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-emerald-950">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-[#070B08] border-b border-emerald-950 text-zinc-400 font-bold uppercase tracking-wider text-xs">
              {columns.map((col) => (
                <th
                  key={col.accessor}
                  onClick={() => col.sortable && handleSort(col.accessor)}
                  className={`px-5 py-3.5 ${col.sortable ? 'cursor-pointer hover:text-[#00E676] select-none' : ''}`}
                >
                  <div className="flex items-center gap-1">
                    {col.header}
                    {col.sortable && sortBy === col.accessor && (
                      <span className="text-[#00E676]">{sortOrder === 'asc' ? '▲' : '▼'}</span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="text-center py-8 text-zinc-500">
                  Завантаження даних...
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="text-center py-8 text-zinc-500">
                  Записів не знайдено
                </td>
              </tr>
            ) : (
              data.map((row, index) => (
                <tr
                  key={row.id || index}
                  className="border-b border-emerald-950/60 hover:bg-emerald-950/25 transition-colors"
                >
                  {columns.map((col) => (
                    <td key={col.accessor} className="px-5 py-3.5 text-zinc-300">
                      {col.cell ? col.cell(row) : row[col.accessor]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex justify-between items-center mt-4 text-xs text-zinc-400">
          <div>
            Сторінка {page} з {totalPages}
          </div>
          <div className="flex gap-2">
            <button
              disabled={page === 1 || loading}
              onClick={() => setPage(page - 1)}
              className="bg-[#070B08] border border-emerald-950 hover:border-[#00E676]/50 disabled:opacity-40 px-3.5 py-1.5 rounded-lg font-semibold transition-colors"
            >
              Назад
            </button>
            <button
              disabled={page === totalPages || loading}
              onClick={() => setPage(page + 1)}
              className="bg-[#070B08] border border-emerald-950 hover:border-[#00E676]/50 disabled:opacity-40 px-3.5 py-1.5 rounded-lg font-semibold transition-colors"
            >
              Вперед
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
