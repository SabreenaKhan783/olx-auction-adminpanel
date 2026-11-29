'use client';

import { useEffect, useState } from 'react';

let toastTimeout = null;

export function showToast(message, type = 'success') {
  const listeners = ToastProvider.listeners || [];
  listeners.forEach((cb) => cb({ message, type }));
}

let ToastProvider = { listeners: [] };

export function ToastProviderWrapper({ children }) {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    ToastProvider.listeners = [
      ...(ToastProvider.listeners || []),
      (toast) => setToasts((prev) => [...prev, toast]),
    ];
    return () => {
      ToastProvider.listeners = ToastProvider.listeners.filter((l) => l !== ToastProvider.listeners?.[0]);
    };
  }, []);

  useEffect(() => {
    if (toasts.length === 0) return;
    const id = setTimeout(() => setToasts((prev) => prev.slice(1)), 3000);
    return () => clearTimeout(id);
  }, [toasts]);

  return (
    <>
      {children}
      <div className="fixed bottom-4 left-4 right-4 z-50 flex flex-col gap-2 sm:left-auto sm:right-4">
        {toasts.map((t, i) => (
          <div
            key={i}
            className={`max-w-sm rounded-xl border px-3 py-2.5 text-sm font-medium shadow-md ${
              t.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : t.type === 'error'
                  ? 'border-red-200 bg-red-50 text-red-800'
                  : 'border-gray-200 bg-gray-50 text-gray-700'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </>
  );
}
