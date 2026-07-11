import React, { useState, useEffect } from 'react';

export default function DataTable({ columns, fetchFn, searchPlaceholder = "Пошук..." }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Стейт для пагінації, сортування та пошуку
  const [page, setPage] = useState(1);
  const [perPage] = useState(10);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('');
  const [sortOrder, setSortOrder] = useState('asc');
  const [totalPages, setTotalPages] = useState(1);

  // Функція завантаження даних із врахуванням фільтрів
  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        per_page: perPage,
        search,
        sort_by: sortBy,
        sort_order: sortOrder
      };
      const response = await fetchFn(params);
      
      // Очікуємо від API або масив, або об'єкт з пагінацією { items, total_pages }
      if (response.data && response.data.items) {
        setData(response.data.items);
        setTotalPages(response.data.total_pages || 1);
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

  // Перезавантажуємо дані при зміні сторінки, сортування або пошуку
  useEffect(() => {
    loadData();
  }, [page, search, sortBy, sortOrder]);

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
    <div className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-6 shadow-xl text-white">
      {/* Панель пошуку */}
      <div className="mb-4">
        <input
          type="text"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder={searchPlaceholder}
          className="w-full max-w-xs bg-zinc-950 border border-zinc-800 rounded px-4 py-2 text-sm focus:outline-none focus:border-emerald-500 transition-colors"
        />
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs rounded p-3 mb-4 text-center">
          {error}
        </div>
      )}

      {/* Таблиця */}
      <div className="overflow-x-auto rounded border border-zinc-800">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-zinc-950 border-b border-zinc-800 text-zinc-400 font-semibold uppercase tracking-wider text-xs">
              {columns.map((col) => (
                <th
                  key={col.accessor}
                  onClick={() => col.sortable && handleSort(col.accessor)}
                  className={`px-6 py-4 ${col.sortable ? 'cursor-pointer hover:text-white select-none' : ''}`}
                >
                  <div className="flex items-center gap-1">
                    {col.header}
                    {col.sortable && sortBy === col.accessor && (
                      <span>{sortOrder === 'asc' ? '▲' : '▼'}</span>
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
                <tr key={row.id || index} className="border-b border-zinc-800 hover:bg-zinc-800/30 transition-colors">
                  {columns.map((col) => (
                    <td key={col.accessor} className="px-6 py-4 text-zinc-300">
                      {col.cell ? col.cell(row) : row[col.accessor]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Пагінація */}
      {totalPages > 1 && (
        <div className="flex justify-between items-center mt-4 text-xs text-zinc-400">
          <div>Сторінка {page} з {totalPages}</div>
          <div className="flex gap-2">
            <button
              disabled={page === 1 || loading}
              onClick={() => setPage(page - 1)}
              className="bg-zinc-950 border border-zinc-800 hover:border-zinc-700 disabled:opacity-40 px-3 py-1.5 rounded font-medium transition-colors"
            >
              Назад
            </button>
            <button
              disabled={page === totalPages || loading}
              onClick={() => setPage(page + 1)}
              className="bg-zinc-950 border border-zinc-800 hover:border-zinc-700 disabled:opacity-40 px-3 py-1.5 rounded font-medium transition-colors"
            >
              Вперед
            </button>
          </div>
        </div>
      )}
    </div>
  );
}