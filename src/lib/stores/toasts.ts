// Toast notification store - Atlas Draft
import { writable } from 'svelte/store';

export interface ToastData {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
  duration?: number;
  persistent?: boolean;
  dismissible?: boolean;
}

export interface Toast extends ToastData {
  createdAt: number;
}

// Store for managing active toasts
export const toasts = writable<Toast[]>([]);

// Helper function to generate unique IDs
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// Add a new toast
export function addToast(data: Omit<ToastData, 'id'>): string {
  const id = generateId();
  const toast: Toast = {
    ...data,
    id,
    createdAt: Date.now(),
    duration: data.duration ?? 5000,
    persistent: data.persistent ?? false,
    dismissible: data.dismissible ?? true,
  };

  toasts.update(current => [...current, toast]);
  return id;
}

// Remove a toast by ID
export function removeToast(id: string): void {
  toasts.update(current => current.filter(toast => toast.id !== id));
}

// Clear all toasts
export function clearToasts(): void {
  toasts.set([]);
}

// Convenience functions for different toast types
export function showSuccess(title: string, message?: string, options?: Partial<ToastData>): string {
  return addToast({
    type: 'success',
    title,
    message,
    ...options,
  });
}

export function showError(title: string, message?: string, options?: Partial<ToastData>): string {
  return addToast({
    type: 'error',
    title,
    message,
    persistent: true, // Errors should be persistent by default
    ...options,
  });
}

export function showWarning(title: string, message?: string, options?: Partial<ToastData>): string {
  return addToast({
    type: 'warning',
    title,
    message,
    ...options,
  });
}

export function showInfo(title: string, message?: string, options?: Partial<ToastData>): string {
  return addToast({
    type: 'info',
    title,
    message,
    ...options,
  });
}

// Subscribe to toast changes for debugging
if (typeof window !== 'undefined' && window.localStorage?.getItem('debug-toasts') === 'true') {
  toasts.subscribe(current => {
    console.log('Toasts updated:', current);
  });
}