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

const showNotif = (title: string, message: string, onOk?: () => void) => {
  if (Platform.OS === "web") {
    window.alert(`${title}\n${message}`);
    if (onOk) onOk();
  } else {
    Alert.alert(title, message, onOk ? [{ text: "OK", onPress: onOk }] : undefined);
  }
};

export default function RegisterScreen() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"penitip" | "jastiper">("penitip");
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const onSubmit = async () => {
    setStatusMsg(null);
    if (!name.trim() || !email.trim() || !password) {
      const msg = "Nama, email, dan password wajib diisi.";
      setStatusMsg({ type: "error", text: msg });
      showNotif("Validasi", msg);
      return;
    }
    if (password.length < 5) {
      const msg = "Password minimal 5 karakter.";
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
          "name=" +
          encodeURIComponent(name.trim()) +
          "&email=" +
          encodeURIComponent(email.trim()) +
          "&password=" +
          encodeURIComponent(password) +
          "&phone=" +
          encodeURIComponent(phone.trim()) +
          "&role=" +
          encodeURIComponent(role),
      };

      const response = await fetch(`${BASE_URL}/register.php`, options);
      if (!response.ok) {
        throw new Error(`HTTP error: ${response.status}`);
      }

      const result = await response.json();
      if (result.result === "success") {
        const msg = "Registrasi berhasil! Silakan login.";
        setStatusMsg({ type: "success", text: msg });
        showNotif("Sukses", msg, () => router.replace("/login"));
      } else {
        const msg = result.message ?? "Registrasi gagal.";
        setStatusMsg({ type: "error", text: msg });
        showNotif("Gagal", msg);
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
      <Text style={styles.title}>Daftar Akun</Text>
      <Text style={styles.subtitle}>
        Satu akun dapat berperan sebagai Penitip maupun Jastiper
      </Text>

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

      <Text style={styles.label}>Nama Lengkap</Text>
      <TextInput
        style={styles.input}
        placeholder="Masukkan nama lengkap"
        value={name}
        onChangeText={setName}
      />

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
        placeholder="Minimal 5 karakter"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <Text style={styles.label}>No. Telepon (Opsional)</Text>
      <TextInput
        style={styles.input}
        placeholder="08xxxxxxxxxx"
        keyboardType="phone-pad"
        value={phone}
        onChangeText={setPhone}
      />

      <Text style={styles.label}>Peran Awal</Text>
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
          title={loading ? "Menyimpan..." : "DAFTAR"}
          onPress={onSubmit}
          disabled={loading}
        />
      </View>

      <View style={styles.footer}>
        <Text>Sudah punya akun? </Text>
        <Link href="/login">
          <Text style={styles.link}>Login di sini</Text>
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
    fontSize: 24,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 4,
    color: "#007AFF",
  },
  subtitle: {
    fontSize: 13,
    textAlign: "center",
    color: "#666",
    marginBottom: 20,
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
