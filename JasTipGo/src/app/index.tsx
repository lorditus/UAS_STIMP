import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Button,
  FlatList,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const showNotif = (title: string, message: string) => {
  if (Platform.OS === "web") {
    window.alert(`${title}\n${message}`);
  } else {
    Alert.alert(title, message);
  }
};

const BASE_URL = "https://ubaya.fun/react/160423098/uas";

const getImageUrl = (path?: string | null): string => {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  return `${BASE_URL}/${path}`;
};

type Category = {
  id: number;
  category_name: string;
};

type CatalogItem = {
  id: number;
  trip_id: number;
  product_name: string;
  description: string;
  price: number;
  stock: number;
  image: string | null;
  trip_name: string;
  destination: string;
  jastiper_name: string;
  categories: { id: number; category_name: string }[];
};

export default function HomeScreen() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [userId, setUserId] = useState<string>("");
  const [userName, setUserName] = useState<string>("");
  const [activeRole, setActiveRole] = useState<string>("penitip");
  const [balance, setBalance] = useState<number>(0);

  const [cari, setCari] = useState<string>("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number>(0);
  const [products, setProducts] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const loadSessionAndProfile = async () => {
    try {
      const uid = await AsyncStorage.getItem("user_id");
      const uname = await AsyncStorage.getItem("user_name");
      const role = await AsyncStorage.getItem("active_role");
      const bal = await AsyncStorage.getItem("balance");

      if (!uid) {
        router.replace("/login");
        return;
      }

      setUserId(uid);
      setUserName(uname ?? "");
      setActiveRole(role ?? "penitip");
      setBalance(Number(bal ?? 0));
      setCheckingSession(false);

      // Ambil saldo terbaru dari server
      const response = await fetch(`${BASE_URL}/get_profile.php`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "user_id=" + encodeURIComponent(uid),
      });
      const json = await response.json();
      if (json.result === "success") {
        setBalance(Number(json.data.balance ?? 0));
        await AsyncStorage.setItem("balance", String(json.data.balance ?? 0));
      }
    } catch (e) {
      console.error("Gagal memuat sesi/profil:", e);
      setCheckingSession(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await fetch(`${BASE_URL}/get_categories.php`);
      const json = await response.json();
      if (json.result === "success") {
        setCategories(json.data ?? []);
      }
    } catch (error) {
      console.error("Gagal memuat kategori:", error);
    }
  };

  const fetchCatalog = async (
    keyword = cari,
    catId = selectedCategory,
    uid = userId
  ) => {
    if (!uid) return;
    setLoading(true);
    try {
      const options = {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body:
          "cari=" +
          encodeURIComponent(keyword) +
          "&category_id=" +
          encodeURIComponent(String(catId)) +
          "&user_id=" +
          encodeURIComponent(uid),
      };

      const response = await fetch(`${BASE_URL}/get_catalog.php`, options);
      if (!response.ok) {
        throw new Error(`HTTP error: ${response.status}`);
      }
      const result = await response.json();
      if (result.result === "success") {
        setProducts(result.data ?? []);
      }
    } catch (error) {
      console.error(error);
      showNotif("Error", "Gagal memuat katalog barang.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSessionAndProfile();
  }, []);

  useEffect(() => {
    if (userId) {
      fetchCategories();
      fetchCatalog(cari, selectedCategory, userId);
    }
  }, [selectedCategory, userId]);

  const handleSwitchRole = async () => {
    const nextRole = activeRole === "penitip" ? "jastiper" : "penitip";
    setActiveRole(nextRole);
    await AsyncStorage.setItem("active_role", nextRole);
    showNotif(
      "Peran Diubah",
      `Sekarang Anda berperan sebagai ${nextRole.toUpperCase()}.`
    );
  };

  const handleLogout = async () => {
    await AsyncStorage.multiRemove([
      "user_id",
      "user_name",
      "active_role",
      "balance",
    ]);
    router.replace("/login");
  };

  if (checkingSession) {
    return (
      <View style={styles.centerLoading}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  const renderTileCard = ({ item }: { item: CatalogItem }) => {
    const imgUrl = getImageUrl(item.image);
    return (
      <TouchableOpacity
        style={styles.tileCard}
        onPress={() =>
          showNotif(
            item.product_name,
            `Trip: ${item.trip_name} (${item.destination})\nHarga: Rp ${Number(
              item.price
            ).toLocaleString("id-ID")}\nStok: ${item.stock}\n\n${
              item.description || "-"
            }`
          )
        }
      >
        {imgUrl !== "" ? (
          <Image
            source={{ uri: imgUrl }}
            style={styles.productImage}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Text style={styles.placeholderText}>No Image</Text>
          </View>
        )}

        <View style={styles.cardBody}>
          <Text style={styles.productName} numberOfLines={2}>
            {item.product_name}
          </Text>
          <Text style={styles.tripName} numberOfLines={1}>
            {item.trip_name} ({item.destination})
          </Text>

          {item.categories && item.categories.length > 0 && (
            <Text style={styles.categoryText} numberOfLines={1}>
              {item.categories.map((c) => c.category_name).join(", ")}
            </Text>
          )}

          <Text style={styles.priceText}>
            Rp {Number(item.price).toLocaleString("id-ID")}
          </Text>
          <Text style={styles.stockText}>Sisa Stok: {item.stock}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header Info User & Peran */}
      <View style={styles.headerCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.welcomeText}>Halo, {userName || "Pengguna"}</Text>
          <Text style={styles.roleText}>
            Peran: {activeRole.toUpperCase()} | Saldo: Rp{" "}
            {balance.toLocaleString("id-ID")}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <Button title="Ganti Peran" onPress={handleSwitchRole} />
          <View style={{ width: 6 }} />
          <Button title="Logout" color="#d9534f" onPress={handleLogout} />
        </View>
      </View>

      {/* Search & Filter Multi-Kategori */}
      <View style={styles.filterCard}>
        <View style={styles.searchRow}>
          <Text style={styles.searchLabel}>Cari:</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Barang, trip, destinasi, kategori..."
            value={cari}
            onChangeText={setCari}
            onSubmitEditing={() => fetchCatalog(cari, selectedCategory, userId)}
          />
          <Button
            title="Cari"
            onPress={() => fetchCatalog(cari, selectedCategory, userId)}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          <TouchableOpacity
            style={[
              styles.catChip,
              selectedCategory === 0 && styles.catChipActive,
            ]}
            onPress={() => setSelectedCategory(0)}
          >
            <Text
              style={[
                styles.catChipText,
                selectedCategory === 0 && styles.catChipTextActive,
              ]}
            >
              Semua
            </Text>
          </TouchableOpacity>

          {categories.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[
                styles.catChip,
                selectedCategory === cat.id && styles.catChipActive,
              ]}
              onPress={() => setSelectedCategory(cat.id)}
            >
              <Text
                style={[
                  styles.catChipText,
                  selectedCategory === cat.id && styles.catChipTextActive,
                ]}
              >
                {cat.category_name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Katalog Tile Grid */}
      {loading ? (
        <ActivityIndicator
          size="large"
          color="#007AFF"
          style={{ marginTop: 30 }}
        />
      ) : (
        <FlatList
          data={products}
          numColumns={2}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderTileCard}
          columnWrapperStyle={styles.row}
          contentContainerStyle={{ paddingBottom: 20 }}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              Belum ada barang pada trip aktif.
            </Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  centerLoading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
    padding: 10,
  },
  headerCard: {
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#ddd",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  welcomeText: {
    fontSize: 16,
    fontWeight: "bold",
  },
  roleText: {
    fontSize: 12,
    color: "#555",
    marginTop: 2,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  filterCard: {
    backgroundColor: "#fff",
    padding: 10,
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#ddd",
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  searchLabel: {
    marginRight: 8,
    fontWeight: "bold",
  },
  searchInput: {
    flex: 1,
    height: 40,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 6,
    paddingHorizontal: 10,
    marginRight: 8,
  },
  categoryScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#ccc",
    backgroundColor: "#f9f9f9",
  },
  catChipActive: {
    backgroundColor: "#007AFF",
    borderColor: "#007AFF",
  },
  catChipText: {
    fontSize: 12,
    color: "#333",
  },
  catChipTextActive: {
    color: "#fff",
    fontWeight: "bold",
  },
  row: {
    justifyContent: "space-between",
  },
  tileCard: {
    backgroundColor: "#fff",
    width: "48.5%",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ddd",
    marginBottom: 10,
    overflow: "hidden",
  },
  productImage: {
    width: "100%",
    height: 120,
  },
  imagePlaceholder: {
    width: "100%",
    height: 120,
    backgroundColor: "#e9ecef",
    justifyContent: "center",
    alignItems: "center",
  },
  placeholderText: {
    color: "#888",
    fontSize: 12,
  },
  cardBody: {
    padding: 8,
  },
  productName: {
    fontSize: 14,
    fontWeight: "bold",
    marginBottom: 2,
  },
  tripName: {
    fontSize: 11,
    color: "#007AFF",
    marginBottom: 2,
  },
  categoryText: {
    fontSize: 11,
    color: "#666",
    fontStyle: "italic",
    marginBottom: 4,
  },
  priceText: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#28a745",
  },
  stockText: {
    fontSize: 11,
    color: "#555",
    marginTop: 2,
  },
  emptyText: {
    textAlign: "center",
    marginTop: 40,
    color: "#777",
  },
});
