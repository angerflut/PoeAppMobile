# Cómo Generar APK de PoeAppMobile

## Problema Actual

El proyecto tiene problemas al generar la APK nativa debido a conflictos con CMake en los siguientes módulos:
- `expo-modules-core`
- `react-native-screens`
- `react-native-gesture-handler`

Error: `WARNING: A restricted method in java.lang.System has been called`

## ✅ Solución 1: Usar Expo Go (Recomendado para desarrollo)

La forma más rápida de probar la aplicación es usando **Expo Go**:

### Pasos:

1. **Instalar Expo Go en tu dispositivo Android:**
   - Descarga desde Google Play Store: [Expo Go](https://play.google.com/store/apps/details?id=host.exp.exponent)

2. **Iniciar el servidor de desarrollo:**
   ```powershell
   cd "C:\Users\cazue\OneDrive\Documentos\ProyectoPOE\PoeAppMobile"
   npm start
   ```

3. **Escanear el código QR:**
   - Abre Expo Go en tu dispositivo
   - Escanea el código QR que aparece en la terminal
   - La app se cargará automáticamente

### Ventajas:
- ✅ No requiere compilación nativa
- ✅ Hot reload instantáneo
- ✅ Funciona en cualquier dispositivo Android
- ✅ Ideal para desarrollo y pruebas

### Desventajas:
- ❌ Requiere conexión a la misma red Wi-Fi
- ❌ No es una APK independiente

---

## ✅ Solución 2: Build en la Nube con EAS Build (Producción)

Para generar una APK real sin configuración local complicada:

### Pasos:

1. **Crear cuenta en Expo:**
   - Ve a [expo.dev](https://expo.dev)
   - Regístrate o inicia sesión

2. **Instalar EAS CLI:**
   ```powershell
   npm install -g eas-cli
   ```

3. **Login en EAS:**
   ```powershell
   cd "C:\Users\cazue\OneDrive\Documentos\ProyectoPOE\PoeAppMobile"
   eas login
   ```

4. **Configurar el proyecto:**
   ```powershell
   eas build:configure
   ```

5. **Generar la APK:**
   ```powershell
   eas build --platform android --profile preview
   ```

6. **Descargar la APK:**
   - El proceso tomará 10-15 minutos
   - Recibirás un enlace para descargar la APK
   - Instálala en tu dispositivo Android

### Ventajas:
- ✅ APK real e instalable
- ✅ No requiere configuración local
- ✅ Proceso automatizado
- ✅ APK firmada y lista para distribución

### Desventajas:
- ❌ Requiere cuenta de Expo
- ❌ El build se hace en la nube (10-15 min)

---

## ⚠️ Solución 3: Build Local (Solo si tienes Android Studio configurado)

Si tienes Android Studio y SDK configurados correctamente:

### Requisitos previos:
- Android Studio instalado
- SDK de Android configurado
- NDK instalado
- CMake instalado
- Variables de entorno configuradas correctamente

### Pasos:

1. **Generar proyecto nativo:**
   ```powershell
   cd "C:\Users\cazue\OneDrive\Documentos\ProyectoPOE\PoeAppMobile"
   npx expo prebuild --platform android
   ```

2. **Build con Gradle:**
   ```powershell
   cd android
   .\gradlew assembleRelease
   ```

3. **Ubicación de la APK:**
   ```
   android/app/build/outputs/apk/release/app-release.apk
   ```

### Problemas conocidos:
- El build falla con errores de CMake
- Requiere configuración específica del entorno
- No recomendado sin experiencia en desarrollo Android nativo

---

## 📦 Estado Actual del Proyecto

### Archivos generados:
- ✅ `eas.json` - Configuración para EAS Build
- ✅ `app.json` - Configuración actualizada con package y permisos
- ✅ `dist/` - Bundle de producción exportado
- ✅ `android/` - Proyecto nativo generado

### Configuración Android en `app.json`:
```json
"android": {
  "package": "com.poe.appmobile",
  "versionCode": 1,
  "permissions": [
    "INTERNET",
    "ACCESS_NETWORK_STATE"
  ]
}
```

---

## 🎯 Recomendación

**Para desarrollo y pruebas inmediatas:**
→ Usa **Solución 1 (Expo Go)**

**Para distribución a usuarios finales:**
→ Usa **Solución 2 (EAS Build)**

**Para builds locales (avanzado):**
→ Solución 3 requiere resolver problemas de CMake primero

---

## 🔧 Comandos Útiles

### Ver logs del build:
```powershell
cd android
.\gradlew assembleDebug --stacktrace --info
```

### Limpiar build:
```powershell
cd android
.\gradlew clean
```

### Verificar configuración de Android:
```powershell
npx expo doctor
```

### Ver dependencias instaladas:
```powershell
cd android
.\gradlew app:dependencies
```

---

## 📱 Información de la APK

- **Nombre del paquete:** `com.poe.appmobile`
- **Versión:** `1.0.0`
- **Version Code:** `1`
- **Min SDK:** 24 (Android 7.0)
- **Target SDK:** 36 (Android 14+)

---

## 🆘 Soporte

Si tienes problemas:
1. Verifica que Node.js esté actualizado (v18 o superior)
2. Verifica que tienes espacio en disco suficiente
3. Limpia el caché: `npx expo start -c`
4. Reinstala dependencias: `rm -rf node_modules && npm install`
