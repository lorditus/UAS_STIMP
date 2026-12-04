import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { AuthUser } from '../types/auth';
import { CatalogCategory } from '../types/catalog';
import { BasicApiResponse, TripDetail } from '../types/trip';
import { postApi, uploadImageApi } from '../services/api';
import { getImageUrl } from '../services/image';
import { formatPriceInput, parsePriceInput } from '../utils/currency';

interface ProductFormScreenProps {
  user: AuthUser;
  tripId: number;
  productId: number | null;
  onBack: () => void;
  onSaved: () => void;
}

interface SelectedImage {
  uri: string;
}

export default function ProductFormScreen({
  user,
  tripId,
  productId,
  onBack,
  onSaved,
}: ProductFormScreenProps) {
  const isEditing = productId !== null;
  const [productName, setProductName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('0');
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);
  const [originalCategoryIds, setOriginalCategoryIds] = useState<number[]>([]);
  const [existingImage, setExistingImage] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<SelectedImage | null>(null);
  const [isPickerVisible, setIsPickerVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    const loadFormData = async () => {
      setIsLoading(true);
      setErrorMessage('');
      try {
        const categoryPromise = postApi<BasicApiResponse<CatalogCategory[]>>('get_categories.php');
        const tripPromise = postApi<BasicApiResponse<TripDetail>>('get_trip_detail.php', { trip_id: tripId });
        const [categoryResponse, tripResponse] = await Promise.all([categoryPromise, tripPromise]);

        if (categoryResponse.result !== 'success') {
          throw new Error(categoryResponse.message || 'Daftar kategori gagal dimuat.');
        }
        if (tripResponse.result !== 'success' || !tripResponse.data) {
          throw new Error(tripResponse.message || 'Data trip tidak ditemukan.');
        }
        if (!isMounted) return;

        setCategories(categoryResponse.data || []);

        if (productId !== null) {
          const product = tripResponse.data.products.find((item) => item.id === productId);
          if (!product) throw new Error('Barang yang akan diedit tidak ditemukan.');
          setProductName(product.product_name || '');
          setDescription(product.description || '');
          setPrice(formatPriceInput(String(Math.round(Number(product.price ?? 0)))));
          setStock(String(product.stock ?? 0));
          setExistingImage(product.image || null);
          const currentIds = (product.categories || []).map((category) => Number(category.id));
          setSelectedCategoryIds(currentIds);
          setOriginalCategoryIds(currentIds);
        }
      } catch (error) {
        if (isMounted) setErrorMessage(error instanceof Error ? error.message : 'Gagal memuat formulir barang.');
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    void loadFormData();
    return () => {
      isMounted = false;
    };
  }, [productId, tripId]);

  const previewUri = useMemo(() => {
    if (selectedImage) return selectedImage.uri;
    return getImageUrl(existingImage);
  }, [existingImage, selectedImage]);

  const toggleCategory = (categoryId: number) => {
    setSelectedCategoryIds((current) =>
      current.includes(categoryId)
        ? current.filter((id) => id !== categoryId)
        : [...current, categoryId],
    );
  };

  const openCamera = async () => {
    setIsPickerVisible(false);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Izin kamera diperlukan', 'Izinkan akses kamera untuk mengambil foto barang.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
      });
      if (!result.canceled && result.assets[0]) {
        await prepareImage(result.assets[0].uri, result.assets[0].width);
      }
    } catch (error) {
      Alert.alert('Kamera tidak dapat dibuka', error instanceof Error ? error.message : 'Terjadi kesalahan.');
    }
  };

  const openGallery = async () => {
    setIsPickerVisible(false);
    try {
      // Android 13+ dan iOS dapat memakai system photo picker tanpa meminta
      // akses penuh ke seluruh galeri pengguna.
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
      });
      if (!result.canceled && result.assets?.[0]) {
        await prepareImage(result.assets[0].uri, result.assets[0].width);
      }
    } catch (error) {
      Alert.alert('Galeri tidak dapat dibuka', error instanceof Error ? error.message : 'Terjadi kesalahan.');
    }
  };

  const prepareImage = async (uri: string, width: number) => {
    try {
      // Backend menyimpan foto dengan ekstensi .png, jadi hasil dipastikan PNG.
      // manipulateAsync kompatibel dengan versi expo-image-manipulator yang lebih lama.
      const actions = width > 1000 ? [{ resize: { width: 1000 } }] : [];
      const pngImage = await ImageManipulator.manipulateAsync(
        uri,
        actions,
        {
          format: ImageManipulator.SaveFormat.PNG,
          compress: 0.8,
        },
      );

      if (!pngImage.uri) {
        throw new Error('File foto hasil pemrosesan tidak ditemukan.');
      }
      setSelectedImage({ uri: pngImage.uri });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      Alert.alert('Foto tidak dapat diproses', message || 'Terjadi kesalahan saat memproses foto.');
    }
  };

  const saveProduct = async () => {
    const numericPrice = parsePriceInput(price);
    const numericStock = Number(stock);

    if (!productName.trim()) {
      Alert.alert('Nama barang wajib diisi', 'Masukkan nama barang terlebih dahulu.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      Alert.alert('Harga tidak valid', 'Masukkan harga lebih dari 0.');
      return;
    }
    if (!Number.isInteger(numericStock) || numericStock < 0) {
      Alert.alert('Stok tidak valid', 'Stok harus berupa angka bulat dan tidak boleh negatif.');
      return;
    }

    setIsSaving(true);
    try {
      let imagePath = '';

      if (selectedImage) {
        // Kirim sebagai multipart file. Endpoint PHP memang mendukung $_FILES['image'];
        // cara ini lebih stabil dibanding mengirim Base64 besar sebagai form-urlencoded.
        const uploadResponse = await uploadImageApi<BasicApiResponse>(
          'uploadimage.php',
          user.user_id,
          selectedImage.uri,
        );
        if (uploadResponse.result !== 'success' || !uploadResponse.file_path) {
          throw new Error(uploadResponse.message || 'Foto barang gagal diunggah ke server.');
        }
        imagePath = uploadResponse.file_path;
      }

      const productPayload = {
        product_name: productName.trim(),
        description: description.trim(),
        price: numericPrice,
        stock: numericStock,
        image: imagePath,
      };

      if (isEditing && productId !== null) {
        const updateResponse = await postApi<BasicApiResponse>('update_product.php', {
          product_id: productId,
          ...productPayload,
          is_active: 1,
        });
        if (updateResponse.result !== 'success') {
          throw new Error(updateResponse.message || updateResponse.Error || 'Data barang gagal diperbarui.');
        }

        const categoryChanges = [
          ...originalCategoryIds
            .filter((id) => !selectedCategoryIds.includes(id))
            .map((categoryId) => ({ endpoint: 'delete_product_category.php', categoryId })),
          ...selectedCategoryIds
            .filter((id) => !originalCategoryIds.includes(id))
            .map((categoryId) => ({ endpoint: 'add_product_category.php', categoryId })),
        ];

        for (const change of categoryChanges) {
          const categoryResponse = await postApi<BasicApiResponse>(change.endpoint, {
            product_id: productId,
            category_id: change.categoryId,
          });
          if (categoryResponse.result !== 'success') {
            throw new Error(categoryResponse.message || categoryResponse.Error || 'Kategori barang gagal diperbarui.');
          }
        }
      } else {
        const insertResponse = await postApi<BasicApiResponse>('insert_product.php', {
          trip_id: tripId,
          ...productPayload,
          category_ids: JSON.stringify(selectedCategoryIds),
        });
        if (insertResponse.result !== 'success') {
          throw new Error(insertResponse.message || insertResponse.Error || 'Barang gagal ditambahkan.');
        }
      }

      Alert.alert('Berhasil', isEditing ? 'Data barang berhasil diperbarui.' : 'Barang berhasil ditambahkan ke katalog.', [
        { text: 'OK', onPress: onSaved },
      ]);
    } catch (error) {
      Alert.alert('Gagal menyimpan barang', error instanceof Error ? error.message : 'Terjadi kesalahan.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color="#5268B5" />
        <Text style={styles.stateText}>Menyiapkan formulir barang...</Text>
      </View>
    );
  }

  if (errorMessage) {
    return (
      <View style={styles.centerState}>
        <Text style={styles.errorTitle}>Formulir tidak dapat dibuka</Text>
        <Text style={styles.stateText}>{errorMessage}</Text>
        <Pressable style={styles.saveButton} onPress={onBack}>
          <Text style={styles.saveButtonText}>Kembali</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={onBack}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.topTitleWrap}>
          <Text style={styles.topTitle}>{isEditing ? 'Edit Barang' : 'Tambah Barang'}</Text>
          <Text style={styles.topSubtitle}>Barang untuk Open Trip #{tripId}</Text>
        </View>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>Foto Barang</Text>
          <Pressable style={styles.imagePicker} onPress={() => setIsPickerVisible(true)}>
            {previewUri ? (
              <Image source={{ uri: previewUri }} style={styles.previewImage} resizeMode="cover" />
            ) : (
              <View style={styles.imagePlaceholder}>
                <Text style={styles.cameraIcon}>＋</Text>
                <Text style={styles.imagePlaceholderTitle}>Pilih Foto Barang</Text>
                <Text style={styles.imagePlaceholderCaption}>Kamera atau galeri</Text>
              </View>
            )}
          </Pressable>
          {selectedImage && <Text style={styles.imageSelectedText}>Foto baru siap diunggah saat disimpan.</Text>}

          <Text style={styles.fieldLabel}>Nama Barang *</Text>
          <TextInput value={productName} onChangeText={setProductName} placeholder="Contoh: Tokyo Banana" placeholderTextColor="#AAA49B" style={styles.input} />

          <Text style={styles.fieldLabel}>Deskripsi</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Deskripsi singkat barang..."
            placeholderTextColor="#AAA49B"
            multiline
            textAlignVertical="top"
            style={styles.textArea}
          />

          <Text style={styles.fieldLabel}>Harga (Rp) *</Text>
          <TextInput
            value={price}
            onChangeText={(value) => setPrice(formatPriceInput(value))}
            placeholder="150.000"
            placeholderTextColor="#AAA49B"
            keyboardType="number-pad"
            style={styles.input}
          />
          <Text style={styles.categoryHint}>Contoh: Rp 150.000</Text>

          <Text style={styles.fieldLabel}>Stok *</Text>
          <TextInput value={stock} onChangeText={setStock} placeholder="10" placeholderTextColor="#AAA49B" keyboardType="number-pad" style={styles.input} />

          <View style={styles.categoryHeader}>
            <View>
              <Text style={styles.fieldLabel}>Kategori</Text>
            </View>
            <Text style={styles.selectedCount}>{selectedCategoryIds.length} dipilih</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryViewport} contentContainerStyle={styles.categoryList}>
            {categories.map((category) => {
              const isSelected = selectedCategoryIds.includes(category.id);
              return (
                <Pressable
                  key={category.id}
                  onPress={() => toggleCategory(category.id)}
                  style={[styles.categoryChip, isSelected && styles.categoryChipActive]}
                >
                  <Text style={[styles.categoryChipText, isSelected && styles.categoryChipTextActive]}>
                    {isSelected ? '✓ ' : ''}{category.category_name}
                  </Text>
                </Pressable>
              );
            })}
            {categories.length === 0 && <Text style={styles.categoryHint}>Belum ada kategori pada database.</Text>}
          </ScrollView>
        </View>

        <Pressable disabled={isSaving} onPress={() => void saveProduct()} style={[styles.saveButton, isSaving && styles.disabledButton]}>
          {isSaving ? <ActivityIndicator color="#26345A" /> : <Text style={styles.saveButtonText}>{isEditing ? 'Simpan Perubahan' : 'Tambah Barang'}</Text>}
        </Pressable>
      </ScrollView>

      <Modal visible={isPickerVisible} transparent animationType="slide" onRequestClose={() => setIsPickerVisible(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setIsPickerVisible(false)}>
          <Pressable style={styles.bottomSheet} onPress={() => undefined}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Pilih Foto Barang</Text>
            <Text style={styles.sheetSubtitle}>Ambil foto baru atau pilih dari galeri perangkat.</Text>
            <Pressable style={styles.sheetOption} onPress={() => void openCamera()}>
              <Text style={styles.sheetOptionTitle}>Ambil dari Kamera</Text>
              <Text style={styles.sheetOptionCaption}>Gunakan kamera perangkat</Text>
            </Pressable>
            <Pressable style={styles.sheetOption} onPress={() => void openGallery()}>
              <Text style={styles.sheetOptionTitle}>Pilih dari Galeri</Text>
              <Text style={styles.sheetOptionCaption}>Gunakan foto yang tersimpan</Text>
            </Pressable>
            <Pressable style={styles.sheetCancel} onPress={() => setIsPickerVisible(false)}>
              <Text style={styles.sheetCancelText}>Batal</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}


const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F3EF' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 48, paddingBottom: 16 },
  backButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#EAE6DF' },
  backText: { color: '#5268B5', fontSize: 29, lineHeight: 32, marginTop: -3 },
  topTitleWrap: { marginLeft: 12, flex: 1 },
  topTitle: { color: '#252824', fontSize: 19, fontWeight: '900' },
  topSubtitle: { color: '#8A867E', fontSize: 10, marginTop: 3 },
  content: { paddingHorizontal: 18, paddingBottom: 36 },
  formCard: { backgroundColor: '#FFFFFF', borderRadius: 17, borderWidth: 1, borderColor: '#EAE7E0', padding: 16 },
  sectionTitle: { color: '#252824', fontSize: 14, fontWeight: '900', marginBottom: 12 },
  imagePicker: { height: 185, borderRadius: 13, overflow: 'hidden', backgroundColor: '#F3F4F0', borderWidth: 1, borderColor: '#D8E0FF', borderStyle: 'dashed' },
  previewImage: { width: '100%', height: '100%' },
  imagePlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  cameraIcon: { color: '#5268B5', fontSize: 27, fontWeight: '400' },
  imagePlaceholderTitle: { color: '#5268B5', fontSize: 11, fontWeight: '900', marginTop: 7 },
  imagePlaceholderCaption: { color: '#9A9D94', fontSize: 9, marginTop: 4 },
  imageSelectedText: { color: '#5268B5', fontSize: 9, marginTop: 7 },
  fieldLabel: { color: '#575D56', fontSize: 10, fontWeight: '800', marginTop: 15, marginBottom: 7 },
  input: { borderWidth: 1, borderColor: '#E8E4DD', backgroundColor: '#FEFDFC', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 12, color: '#272C27' },
  textArea: { minHeight: 85, borderWidth: 1, borderColor: '#E8E4DD', backgroundColor: '#FEFDFC', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 12, color: '#272C27' },
  categoryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 3 },
  categoryHint: { color: '#A19B92', fontSize: 9, marginTop: 3 },
  selectedCount: { color: '#5268B5', fontSize: 9, fontWeight: '800', marginBottom: 2 },
  categoryViewport: { height: 40, flexGrow: 0, flexShrink: 0, marginTop: 9 },
  categoryList: { alignItems: 'center', gap: 7, paddingRight: 4 },
  categoryChip: { borderWidth: 1, borderColor: '#E5E1DA', backgroundColor: '#FFFFFF', borderRadius: 20, paddingHorizontal: 11, paddingVertical: 8 },
  categoryChipActive: { borderColor: '#99ACFF', backgroundColor: '#99ACFF' },
  categoryChipText: { color: '#757169', fontSize: 9, fontWeight: '700' },
  categoryChipTextActive: { color: '#26345A' },
  saveButton: { marginTop: 15, borderRadius: 12, backgroundColor: '#99ACFF', alignItems: 'center', justifyContent: 'center', minHeight: 47 },
  saveButtonText: { color: '#26345A', fontSize: 12, fontWeight: '900' },
  disabledButton: { opacity: 0.6 },
  centerState: { flex: 1, backgroundColor: '#F5F3EF', alignItems: 'center', justifyContent: 'center', padding: 24 },
  stateText: { color: '#858078', fontSize: 11, textAlign: 'center', marginTop: 8, lineHeight: 16 },
  errorTitle: { color: '#343A34', fontSize: 15, fontWeight: '800' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(22, 27, 23, 0.38)', justifyContent: 'flex-end' },
  bottomSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 28 },
  sheetHandle: { width: 38, height: 4, borderRadius: 3, backgroundColor: '#DCD9D2', alignSelf: 'center', marginBottom: 16 },
  sheetTitle: { color: '#252824', fontSize: 16, fontWeight: '900' },
  sheetSubtitle: { color: '#8D887F', fontSize: 10, marginTop: 5, marginBottom: 13 },
  sheetOption: { paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#F0EDE7' },
  sheetOptionTitle: { color: '#303630', fontSize: 12, fontWeight: '800' },
  sheetOptionCaption: { color: '#9A958C', fontSize: 9, marginTop: 4 },
  sheetCancel: { alignItems: 'center', paddingVertical: 13, marginTop: 5 },
  sheetCancelText: { color: '#9C6551', fontSize: 11, fontWeight: '900' },
});
