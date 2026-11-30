import AsyncStorage from "@react-native-async-storage/async-storage";
import { Link, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Button,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const BASE_URL = "https://ubaya.fun/react/160423098/uas";

const showNotif = (title: string, message: string) => {
  if (Platform.OS === "web") {
    window.alert(`${title}\n${message}`);
  } else {
    Alert.alert(title, message);
  }
};

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"penitip" | "jastiper">("penitip");
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const doLogin = async () => {
    setStatusMsg(null);
    if (!email.trim() || !password) {
      const msg = "Email dan password wajib diisi.";
      setStatusMsg({ type: "error", text: msg });
      showNotif("Validasi", msg);
      return;
    }

    setLoading(true);
    try {
      const options = {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body:
          "email=" +
          encodeURIComponent(email.trim()) +
          "&password=" +
          encodeURIComponent(password) +
          "&role=" +
          encodeURIComponent(role),
      };

      const response = await fetch(`${BASE_URL}/login.php`, options);
      if (!response.ok) {
        throw new Error(`HTTP error: ${response.status}`);
      }

      const json = await response.json();
      if (json.result === "success") {
        await AsyncStorage.setItem("user_id", String(json.data.user_id));
        await AsyncStorage.setItem("user_name", json.data.name ?? "");
        await AsyncStorage.setItem("active_role", json.data.active_role ?? role);
        await AsyncStorage.setItem("balance", String(json.data.balance ?? 0));

        const msg = `Login berhasil! Selamat datang, ${json.data.name}.`;
        setStatusMsg({ type: "success", text: msg });
        showNotif("Sukses", msg);
        router.replace("/");
      } else {
        const msg = json.message ?? "Email atau password salah.";
        setStatusMsg({ type: "error", text: msg });
        showNotif("Login Gagal", msg);
      }
    } catch (error) {
      console.error(error);
      const msg = "Gagal terhubung ke server. Periksa koneksi atau URL backend.";
      setStatusMsg({ type: "error", text: msg });
      showNotif("Error", msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>JasTipGo</Text>
      <Text style={styles.subtitle}>Masuk ke akun Anda</Text>

      {statusMsg && (
        <View
          style={[
            styles.notifBox,
            statusMsg.type === "success" ? styles.notifSuccess : styles.notifError,
          ]}
        >
          <Text
            style={
              statusMsg.type === "success" ? styles.notifTextSuccess : styles.notifTextError
            }
          >
            {statusMsg.text}
          </Text>
        </View>
      )}

      <Text style={styles.label}>Email</Text>
      <TextInput
        style={styles.input}
        placeholder="contoh@email.com"
        keyboardType="email-address"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />

      <Text style={styles.label}>Password</Text>
      <TextInput
        style={styles.input}
        placeholder="Masukkan password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <Text style={styles.label}>Masuk Sebagai</Text>
      <View style={styles.roleRow}>
        <TouchableOpacity
          style={[styles.roleBtn, role === "penitip" && styles.roleBtnActive]}
          onPress={() => setRole("penitip")}
        >
          <Text style={[styles.roleText, role === "penitip" && styles.roleTextActive]}>
            Penitip
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.roleBtn, role === "jastiper" && styles.roleBtnActive]}
          onPress={() => setRole("jastiper")}
        >
          <Text style={[styles.roleText, role === "jastiper" && styles.roleTextActive]}>
            Jastiper
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.buttonContainer}>
        <Button
          title={loading ? "Memproses..." : "LOGIN"}
          onPress={doLogin}
          disabled={loading}
        />
      </View>

      <View style={styles.footer}>
        <Text>Belum punya akun? </Text>
        <Link href="/register">
          <Text style={styles.link}>Daftar di sini</Text>
        </Link>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
    backgroundColor: "#fff",
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 4,
    color: "#007AFF",
  },
  subtitle: {
    fontSize: 14,
    textAlign: "center",
    color: "#666",
    marginBottom: 24,
  },
  label: {
    marginBottom: 5,
    fontWeight: "bold",
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 6,
    paddingHorizontal: 10,
    marginBottom: 14,
  },
  roleRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },
  roleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 6,
    alignItems: "center",
  },
  roleBtnActive: {
    backgroundColor: "#007AFF",
    borderColor: "#007AFF",
  },
  roleText: {
    color: "#333",
    fontWeight: "bold",
  },
  roleTextActive: {
    color: "#fff",
  },
  buttonContainer: {
    marginTop: 4,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 20,
  },
  link: {
    color: "#007AFF",
    fontWeight: "bold",
  },
  notifBox: {
    padding: 10,
    borderRadius: 6,
    marginBottom: 14,
    borderWidth: 1,
  },
  notifSuccess: {
    backgroundColor: "#d4edda",
    borderColor: "#c3e6cb",
  },
  notifError: {
    backgroundColor: "#f8d7da",
    borderColor: "#f5c6cb",
  },
  notifTextSuccess: {
    color: "#155724",
    fontSize: 13,
  },
  notifTextError: {
    color: "#721c24",
    fontSize: 13,
  },
});
