# Registro de decisiones

## D-01 · Canal de voz: opción A (realtime) vs. B (pipeline) — PENDIENTE DE MEDIR

**Estado:** abierta. Se decide con datos de la página `/lab` (Fase 0, plan §2).

Configuración por defecto mientras tanto: `VOICE_PROVIDER=pipeline` (opción B), porque cumple SEG-01 por construcción (solo se manda el segmento detectado por el VAD) y deja cambiar cada pieza (STT, LLM, TTS) por separado.

| Métrica | Opción A | Opción B | Meta |
| --- | --- | --- | --- |
| Latencia p50 / p95 | | | ≤ 1.0 s / ≤ 1.5 s |
| Corte por barge-in | | | ≤ 300 ms |
| Transcripción de susurros (WER) | | | ≤ 15 % |
| Respuestas indebidas a ruido | | | ≤ 1 por 8 h |
| Costo por sesión de 20 min + 8 h pasivo | | | ≤ USD 0.15 |

Cómo medir: entra a `/lab`, elige el canal y la sensibilidad, y corre el set de audio de `tests/audio-fixtures/` en Safari iOS y Chrome Android con la pantalla encendida.

## D-05 · Inicio de sesión solo con Google (cambia RF-01)

**Decisión (01/12/2026):** la app usa únicamente Google para entrar; se quitó correo/contraseña.

**Por qué:** no guardamos contraseñas (nada que filtrar ni atacar por fuerza bruta), Google aporta verificación en dos pasos y detección de accesos sospechosos, y el correo llega verificado.

**Cómo se aplica en tres capas:** la pantalla `/entrar` solo ofrece Google; la API (`requireUser`) rechaza cualquier token cuyo `sign_in_provider` no sea `google.com`; y las reglas de Firestore/Storage exigen lo mismo. Si alguien activara otro proveedor en la consola por error, seguiría sin poder usar la app.

## D-06 · IA gratis con Gemini sin exponer datos personales

**Decisión (01/12/2026):** usar el plan gratuito de Gemini sin facturación. En ese plan Google puede usar lo enviado para mejorar sus productos y personas pueden revisarlo, y sus términos piden no enviar información personal o sensible. Por eso la app tiene dos modos (`NEXT_PUBLIC_AI_MODE`):

| | **privado** (por defecto) | **completo** (solo pruebas) |
| --- | --- | --- |
| Voz del guía | Voz del dispositivo (`speechSynthesis`) | Gemini TTS |
| Escuchar al usuario | Reconocimiento en el dispositivo (`processLocally`); si el navegador solo puede en la nube, no se usa | VAD local + audio del segmento a Gemini |
| Guion | Gemini recibe solo técnica, duración y nivel; nombre, objetivos y dream signs se insertan en nuestro servidor | Gemini con datos seudonimizados |
| Análisis del sueño | Reglas locales en el servidor | Gemini con nombres, correos, teléfonos y números censurados y restaurados al volver |
| Respuestas en vivo | Reglas locales y frases pre-escritas | Gemini con la transcripción censurada |
| Aviso en pantalla | No hace falta | Banner fijo de “modo de prueba” |

**Garantías en el servidor:** en modo privado las rutas que reciben audio (`/api/voice/turn`, `/api/voice/tts`, `/api/dreams/transcribe`, `/api/token`) responden 403, así que aunque alguien modifique el navegador no puede mandar audio a un proveedor.

**Límite honesto de la censura:** protege la identidad, no el contenido del sueño ni la voz. Por eso el modo completo es solo para pruebas con datos inventados.

**Para mejorar calidad sin exponer datos más adelante:** activar facturación (`GEMINI_TIER=paid`) o un modelo abierto auto-hospedado.

**Proveedores eliminados:** se quitaron Anthropic y OpenAI (código, dependencias, la ruta `/api/token` del canal realtime y `api.openai.com` de la CSP). Gemini es el único proveedor. Si en la Fase 0 se quiere comparar un canal realtime, la alternativa es Gemini Live con tokens efímeros.

## D-02 · Los datos sensibles se cifran en la aplicación

Firestore ya cifra en reposo, pero el diario, las transcripciones, el guion, el nombre y los objetivos se cifran además con AES-256-GCM y una llave por usuario (HKDF). Así ni un administrador con acceso a la consola puede leer el diario (SEG-10). Costo: no se puede buscar por texto en la base; la búsqueda (RF-10) se hace en el servidor tras descifrar.

## D-03 · El navegador no escribe en Firestore

Todas las escrituras pasan por la API (Admin SDK), que valida con zod, aplica rate limit y cifra. Las reglas de Firestore niegan toda escritura del cliente.

## D-04 · Clasificación en dos capas

Comandos, ruido y seguridad se resuelven con reglas locales (sin costo ni latencia). Solo lo ambiguo va al LLM. El protocolo de calma y la respuesta a crisis son deterministas y no dependen de la IA ni de la red.
