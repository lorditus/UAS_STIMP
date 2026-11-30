# JasTipGo Backend API Documentation

Base URL: `https://ubaya.fun/react/160423098/uas/` (atau `https://ubaya.cloud/react/160423098/uas/`)

Semua request `POST` menggunakan `Content-Type: application/x-www-form-urlencoded` (sesuai standar React Native di kelas), kecuali `uploadimage.php` yang mendukung Base64 via `POST` maupun `FormData`.

---

## 1. Otentikasi & Profil
- **`register.php`** (`POST`): `name`, `email`, `password`, `phone` (opsional), `role` (opsional: `penitip`/`jastiper`). Otomatis membuat `user_roles` (`penitip` & `jastiper`), `wallets`, dan `carts`.
- **`login.php`** (`POST`): `email`, `password`, `role` (opsional). Mengembalikan `user_id`, `name`, `email`, `balance`, `active_role`, `roles`.
- **`get_profile.php`** (`POST`/`GET`): `user_id`. Mengembalikan detail profil, saldo, roles, dan rata-rata rating.
- **`update_profile.php`** (`POST`): `user_id`, `name`, `phone`, `profile_photo` (opsional).

## 2. Katalog, Kategori & Pencarian
- **`get_categories.php`** (`GET`/`POST`): Mengambil semua kategori (`id`, `category_name`, `label`, `value`).
- **`get_catalog.php`** (`POST`/`GET`): `cari` (opsional: cari nama barang/trip/destinasi/kategori), `category_id` (opsional), `trip_id` (opsional), `user_id` (opsional untuk cek `is_favorite`). Mengembalikan barang dari trip aktif beserta nested `categories`.
- **`get_product_detail.php`** (`POST`/`GET`): `id` / `product_id`, `user_id` (opsional).

## 3. Trip, Barang, Multi-Kategori & Summary (Jastiper)
- **`get_trips.php`** (`POST`/`GET`): `jastiper_id` (opsional), `status` (opsional), `active_only` (`1` untuk filter trip aktif/departed).
- **`get_trip_detail.php`** (`POST`/`GET`): `trip_id`. Mengembalikan detail trip, daftar `products` (+ `categories`), dan `checkins`.
- **`insert_trip.php`** (`POST`): `jastiper_id`, `trip_name`, `destination`, `departure_date`, `return_date`, `description`, `status` (default `active`).
- **`update_trip.php`** (`POST`): `trip_id`, `trip_name`, `destination`, `departure_date`, `return_date`, `description`, `status` (bisa juga kirim `trip_id` & `status` saja untuk ubah ke `departed` / `completed`).
- **`delete_trip.php`** (`POST`): `trip_id`.
- **`insert_product.php`** (`POST`): `trip_id`, `product_name`, `description`, `price`, `stock`, `image`, `category_ids` (opsional, contoh: `"1,2"` atau `"[1,2]"`).
- **`update_product.php`** (`POST`): `product_id`, `product_name`, `description`, `price`, `stock`, `image` (opsional), `is_active` (opsional).
- **`delete_product.php`** (`POST`): `product_id`.
- **`get_available_categories.php`** (`POST`/`GET`): `product_id` (kategori yang belum dipilih untuk `<Picker>`).
- **`add_product_category.php`** (`POST`): `product_id`, `category_id`.
- **`delete_product_category.php`** (`POST`): `product_id`, `category_id`.
- **`get_trip_summary.php`** (`POST`/`GET`): `trip_id` atau `jastiper_id`. Ringkasan barang yang dipesan seluruh pembeli.

## 4. Request Barang & ACC Request
- **`add_request.php`** (`POST`): `user_id`, `trip_id`, `product_name`, `description`, `image`, `requested_qty`.
- **`get_requests.php`** (`POST`/`GET`): `user_id` (Penitip) atau `jastiper_id` / `trip_id` (Jastiper), `status` (opsional).
- **`acc_request.php`** (`POST`): `request_id`, `action` (`approved`/`rejected`), `approved_qty`, `approved_price`, `response`, `category_ids` (opsional). Jika `approved`, otomatis membuat record di `products`.

## 5. Upload Gambar Base64
- **`uploadimage.php`** (`POST`): `id` (ID user/trip/product untuk nama folder `images/[id]/[timestamp].png`), `image` (string Base64 atau `$_FILES['image']`). Mengembalikan `file_path`.

## 6. Shopping Cart, Checkout & Saldo
- **`add_to_cart.php`** (`POST`): `user_id`, `product_id`, `quantity`.
- **`get_cart.php`** (`POST`/`GET`): `user_id`. Mengembalikan item keranjang & `grand_total`.
- **`update_cart_item.php`** (`POST`): `cart_item_id`, `quantity` (jika `<= 0`, item dihapus).
- **`checkout.php`** (`POST`): `user_id`. Memvalidasi stok & saldo, memotong saldo buyer, membuat order Header-Detail per trip, mengurangi stok, dan mengosongkan cart.
- **`get_orders.php`** (`POST`/`GET`): `buyer_id` atau `jastiper_id` atau `order_id`. Mengembalikan order beserta nested `items`.
- **`update_order_status.php`** (`POST`): `order_id`, `status` (`processing` / `completed` / `cancelled`). Saat `completed`, saldo otomatis berpindah ke wallet jastiper!
- **`topup_saldo.php`** (`POST`): `user_id`, `amount`.
- **`get_wallet_history.php`** (`POST`/`GET`): `user_id` *(Fitur Tambahan 1: Riwayat Mutasi Saldo)*.

## 7. Live Trip Tracking GPS + Selfie
- **`checkin_gps.php`** (`POST`): `trip_id`, `latitude`, `longitude`, `location_name`, `selfie_photo`, `notes`.
- **`get_tracking.php`** (`POST`/`GET`): `trip_id`.

## 8. Fitur Tambahan Lainnya
- **`toggle_favorite.php`** (`POST`): `user_id`, `product_id` *(Fitur Tambahan 2: Wishlist/Favorit)*.
- **`get_favorites.php`** (`POST`/`GET`): `user_id`.
- **`add_review.php`** (`POST`): `order_id`, `reviewer_id`, `rating` (1-5), `comment` *(Fitur Tambahan 3: Rating & Ulasan Jastiper)*.
- **`get_reviews.php`** (`POST`/`GET`): `jastiper_id`.
