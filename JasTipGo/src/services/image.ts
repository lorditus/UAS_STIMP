import { API_BASE_URL } from '../config/api';

/** Mengubah path gambar dari database menjadi URL yang bisa dibuka aplikasi. */
export function getImageUrl(imagePath: string | null | undefined): string | null {
  if (!imagePath || !imagePath.trim()) return null;

  const path = imagePath.trim();
  if (/^https?:\/\//i.test(path)) return path;

  return `${API_BASE_URL.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}
