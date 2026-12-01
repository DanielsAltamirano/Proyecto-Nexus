// URL por defecto para Emulador de Android Studio apuntando al backend Laravel local (php artisan serve --host=0.0.0.0 --port=8000)
// En dispositivo físico por USB usar `adb reverse tcp:8000 tcp:8000` con http://127.0.0.1:8000/api/v1 o la IP local de tu PC.
export const DEFAULT_API_BASE_URL = 'http://10.0.2.2:8000/api/v1';
export const REQUEST_TIMEOUT_MS = 15000;
