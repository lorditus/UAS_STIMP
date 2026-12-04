import { API_BASE_URL, API_TIMEOUT_MS } from '../config/api';
import * as FileSystem from 'expo-file-system/legacy';

export type FormValue = string | number | boolean | null | undefined;
export type FormDataMap = Record<string, FormValue>;

/** Mengirim data form-urlencoded seperti yang digunakan oleh endpoint PHP. */
export async function postApi<T>(
  endpoint: string,
  values: FormDataMap = {},
): Promise<T> {
  const body = Object.entries(values)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(
      ([key, value]) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`,
    )
    .join('&');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
      signal: controller.signal,
    });

    const responseText = await response.text();
    let result: T;

    try {
      result = JSON.parse(responseText) as T;
    } catch {
      throw new Error(
        'Respons server bukan JSON. Periksa URL backend dan konfigurasi PHP.',
      );
    }

    if (!response.ok) {
      throw new Error(`Server memberikan HTTP ${response.status}.`);
    }

    return result;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Koneksi ke server terlalu lama. Coba lagi.');
    }

    if (error instanceof TypeError) {
      throw new Error(
        'Tidak dapat terhubung ke server. Periksa koneksi internet dan URL backend.',
      );
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Upload foto memakai native FileSystem multipart uploader.
 * Jangan gunakan fetch + FormData berisi object { uri, name, type } di Expo SDK 58,
 * karena implementasi fetch Expo tidak menerima bentuk FormDataPart React Native lama.
 *
 * Backend uploadimage.php menerima file pada $_FILES['image'] dan user pada $_POST['id'].
 */
export async function uploadImageApi<T>(
  endpoint: string,
  userId: number,
  imageUri: string,
): Promise<T> {
  if (!imageUri) {
    throw new Error('Lokasi file foto tidak ditemukan. Pilih foto kembali.');
  }

  const url = `${API_BASE_URL.replace(/\/+$/, '')}/${endpoint.replace(/^\/+/, '')}`;

  try {
    const uploadResult = await FileSystem.uploadAsync(url, imageUri, {
      httpMethod: 'POST',
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
      fieldName: 'image',
      mimeType: 'image/png',
      parameters: {
        id: String(userId),
      },
      headers: {
        Accept: 'application/json',
      },
    });

    let result: T;
    try {
      result = JSON.parse(uploadResult.body) as T;
    } catch {
      throw new Error(
        `Server upload tidak mengembalikan JSON (HTTP ${uploadResult.status}). Periksa endpoint uploadimage.php.`,
      );
    }

    if (uploadResult.status < 200 || uploadResult.status >= 300) {
      const apiResult = result as { message?: string; error?: string };
      throw new Error(
        apiResult.message ||
          apiResult.error ||
          `Upload foto gagal (HTTP ${uploadResult.status}).`,
      );
    }

    return result;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Foto gagal diunggah. Periksa koneksi internet dan coba lagi.');
  }
}
