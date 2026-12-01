# SRS — Guía de Sueños Lúcidos con IA y Voz (Oneiro)

> Copia del SRS v1 (01/12/2026). Fuente: documento de requerimientos del proyecto.

## 1. Introducción

### 1.1 Propósito

Este SRS define los requerimientos de Oneiro (nombre provisional), una aplicación web que guía al usuario hacia sueños lúcidos mediante una voz de IA que habla, escucha en tiempo real y adapta la guía según lo que el usuario dice o hace. Está dirigido al equipo de desarrollo, diseño, QA y a quien evalúe el proyecto.

### 1.2 Alcance

El sistema permite:

Llevar un diario de sueños por voz o texto, con detección automática de señales de sueño (dream signs).

Ejecutar sesiones guiadas de inducción (MILD, WBTB, WILD, SSILD) narradas por una voz de IA.

Escuchar al usuario en tiempo real durante la sesión: si habla, susurra o pide algo, la IA responde y ajusta la guía.

Programar recordatorios de chequeos de realidad durante el día.

Mostrar estadísticas de progreso (recuerdo de sueños, sueños lúcidos logrados, técnicas más efectivas).

Fuera de alcance en la v1: dispositivos wearables / EEG, diagnóstico o tratamiento de trastornos del sueño, app nativa (se cubre con PWA).

### 1.3 Definiciones y acrónimos

| Término | Significado |
| --- | --- |
| Sueño lúcido | Sueño en el que la persona sabe que está soñando y puede influir en él |
| MILD | Mnemonic Induction of Lucid Dreams: intención + visualización antes de dormir |
| WBTB | Wake Back To Bed: despertar tras 4–6 h de sueño y volver a dormir con intención |
| WILD | Wake Initiated Lucid Dream: entrar al sueño directamente desde la vigilia consciente |
| SSILD | Senses Initiated Lucid Dream: ciclos de atención a vista, oído y tacto |
| Chequeo de realidad | Acción para verificar si se está soñando (ej. intentar respirar con la nariz tapada) |
| Dream sign | Elemento recurrente en los sueños del usuario que sirve como disparador de lucidez |
| STT / TTS | Speech-to-Text / Text-to-Speech |
| VAD | Voice Activity Detection: detección de cuándo el usuario está hablando |
| LLM | Modelo de lenguaje grande que genera las respuestas del guía |
| PWA | Progressive Web App |

### 1.4 Referencias

IEEE 830-1998 / ISO/IEC/IEEE 29148:2018 — estructura de especificación de requerimientos.

LaBerge, S. — Exploring the World of Lucid Dreaming (base de MILD y WBTB).

Ley Federal de Protección de Datos Personales en Posesión de los Particulares (México).

### 1.5 Organización del documento

La sección 2 describe el producto en general; la 3 y 4 listan requerimientos funcionales y no funcionales; la 5 cubre seguridad, privacidad y bienestar; la 6 la arquitectura; la 7 los casos de uso y datos; la 8 la priorización y el roadmap.

## 2. Descripción general

### 2.1 Perspectiva del producto

Oneiro es un producto nuevo e independiente. Es una web app (PWA) que corre en el navegador del celular o la compu, se conecta a un backend propio y a servicios externos de IA para reconocimiento de voz, generación de respuestas y síntesis de voz. El celular normalmente queda junto a la cama durante la sesión nocturna.

### 2.2 Funciones principales

Onboarding y perfil onírico: cuestionario de hábitos de sueño, experiencia previa y objetivos.

Diario de sueños: registro por voz al despertar, transcripción, etiquetado y detección de dream signs con IA.

Sesión guiada nocturna: la IA narra la inducción elegida, con música/ruido ambiental y volumen que se desvanece.

Escucha activa en tiempo real: el sistema detecta voz del usuario, la transcribe, interpreta la intención y responde con voz sin cortar la experiencia.

Modo WBTB: alarma suave a la hora calculada, reactivación breve y guía para volver a dormir.

Chequeos de realidad: notificaciones durante el día personalizadas con los dream signs del usuario.

Progreso: estadísticas, rachas y recomendaciones de técnica.

### 2.3 Tipos de usuario

| Usuario | Descripción | Necesidad principal |
| --- | --- | --- |
| Principiante | Nunca ha tenido un sueño lúcido o solo por casualidad | Explicaciones simples, rutina guiada paso a paso |
| Intermedio | Ha tenido algunos sueños lúcidos | Mejorar frecuencia y estabilidad del sueño |
| Avanzado | Practica técnicas como WILD regularmente | Sesiones personalizables, poca intervención de la IA |
| Administrador | Equipo del producto | Gestionar guiones base, voces, métricas y moderación |

### 2.4 Entorno de operación

Navegadores: Chrome, Safari (iOS 16.4+ para notificaciones push en PWA), Edge y Firefox recientes.

Dispositivos: smartphones (prioridad), tablets y desktop.

Requiere micrófono, conexión a internet estable durante la conversación y permisos de notificaciones.

### 2.5 Restricciones de diseño

La conversación de voz debe sentirse natural: latencia objetivo menor a 1.5 s de fin de habla a inicio de respuesta.

Safari en iOS limita el audio y el micrófono en segundo plano: la sesión requiere pantalla encendida en modo oscuro o la instalación como PWA con wake lock.

El costo por minuto de las APIs de voz e IA debe mantenerse dentro del presupuesto del plan gratuito / premium.

La app no es un dispositivo médico y no debe presentarse como tal.

### 2.6 Supuestos y dependencias

El usuario duerme con el celular cerca, conectado a corriente.

Se cuenta con un proveedor de STT en streaming, un LLM y un TTS con voces en español latino.

El usuario acepta explícitamente el uso del micrófono durante la sesión.

## 3. Requerimientos funcionales

Prioridad: A = imprescindible para el MVP, M = importante, B = deseable.

### 3.1 Cuentas y perfil

| ID | Requerimiento | Prioridad |
| --- | --- | --- |
| RF-01 | El sistema permitirá registro e inicio de sesión con correo/contraseña y Google. | A |
| RF-02 | El sistema aplicará un cuestionario de onboarding: horario de sueño, frecuencia de recuerdo, experiencia en lucidez y objetivos. | A |
| RF-03 | El usuario podrá elegir voz del guía (al menos 3 voces en español), velocidad y tono (calmado, neutro, motivador). | M |
| RF-04 | El usuario podrá exportar y borrar todos sus datos desde la configuración. | A |

### 3.2 Diario de sueños

| ID | Requerimiento | Prioridad |
| --- | --- | --- |
| RF-05 | El usuario podrá registrar un sueño por voz con un solo toque, incluso con la pantalla en modo nocturno. | A |
| RF-06 | El sistema transcribirá el audio y permitirá editar el texto. | A |
| RF-07 | La IA generará un título, resumen, emociones y etiquetas (personajes, lugares, objetos) por cada sueño. | M |
| RF-08 | La IA detectará dream signs recurrentes comparando entradas y los mostrará al usuario. | M |
| RF-09 | El usuario podrá marcar un sueño como lúcido e indicar nivel de lucidez (1–5) y de control (1–5). | A |
| RF-10 | El sistema permitirá buscar y filtrar sueños por fecha, etiqueta o lucidez. | B |

### 3.3 Sesión guiada con voz IA

| ID | Requerimiento | Prioridad |
| --- | --- | --- |
| RF-11 | El usuario podrá iniciar una sesión eligiendo técnica (MILD, WBTB, WILD, SSILD) y duración. | A |
| RF-12 | La IA generará el guion de la sesión personalizándolo con los dream signs y objetivos del usuario. | A |
| RF-13 | El sistema narrará el guion con TTS y mezclará audio ambiental (ruido rosa, lluvia, binaurales opcionales). | A |
| RF-14 | El volumen de la voz bajará gradualmente al final de la inducción para no despertar al usuario. | A |
| RF-15 | El usuario podrá pausar, reanudar o terminar la sesión por voz o con un gesto grande en pantalla. | A |
| RF-16 | El sistema ofrecerá la sesión de inducción también en modo sin conexión con un guion pre-generado (sin escucha activa). | B |

### 3.4 Escucha activa en tiempo real

| ID | Requerimiento | Prioridad |
| --- | --- | --- |
| RF-17 | Con consentimiento, el sistema mantendrá el micrófono abierto durante la sesión y usará VAD local para detectar voz. | A |
| RF-18 | Al detectar voz, el sistema la transcribirá en streaming y la enviará al LLM con el contexto de la sesión. | A |
| RF-19 | La IA clasificará la intervención en: pregunta, petición de control ("más lento", "para"), reporte de estado ("no puedo dormir", "estoy soñando"), habla dormida o ruido. | A |
| RF-20 | Ante una pregunta o petición, la IA responderá por voz en susurro/bajo volumen y ajustará el resto de la guía. | A |
| RF-21 | Ante habla dormida o ruido, la IA no responderá; solo registrará el evento con hora en la bitácora de la sesión. | A |
| RF-22 | El usuario podrá interrumpir a la IA mientras habla (barge-in); la voz se detendrá en menos de 300 ms. | A |
| RF-23 | Si el usuario reporta ansiedad, parálisis del sueño o miedo, la IA cambiará a un protocolo de calma y ofrecerá despertar por completo. | A |
| RF-24 | El usuario podrá usar una palabra clave configurable (ej. "Oneiro, para") para comandos rápidos. | M |
| RF-25 | El sistema mostrará durante la sesión un indicador discreto de micrófono activo. | A |

### 3.5 Modo WBTB y alarmas

| ID | Requerimiento | Prioridad |
| --- | --- | --- |
| RF-26 | El sistema calculará la hora de despertar WBTB según la hora de dormir declarada (por defecto a las 5 h). | A |
| RF-27 | La alarma será progresiva (vibración/sonido suave) y la IA guiará una vigilia breve configurable (10–30 min). | A |
| RF-28 | Tras la vigilia, la IA iniciará la inducción MILD o WILD elegida. | A |

### 3.6 Chequeos de realidad

| ID | Requerimiento | Prioridad |
| --- | --- | --- |
| RF-29 | El usuario podrá programar entre 3 y 15 recordatorios diarios en una ventana horaria. | M |
| RF-30 | Los recordatorios incluirán un chequeo sugerido y, si existen, sus dream signs. | M |
| RF-31 | El usuario podrá registrar que hizo el chequeo para contarlo en sus estadísticas. | B |

### 3.7 Progreso y análisis

| ID | Requerimiento | Prioridad |
| --- | --- | --- |
| RF-32 | El sistema mostrará sueños registrados, sueños lúcidos, racha y tasa de recuerdo por semana. | M |
| RF-33 | El sistema comparará la efectividad de cada técnica para el usuario. | B |
| RF-34 | La IA dará un resumen semanal con una recomendación concreta. | B |

### 3.8 Administración

| ID | Requerimiento | Prioridad |
| --- | --- | --- |
| RF-35 | El administrador podrá editar guiones base, prompts del sistema y textos de seguridad sin redeploy. | M |
| RF-36 | El administrador verá métricas agregadas y anónimas de uso y costo por sesión. | M |

## 4. Requerimientos no funcionales

| ID | Categoría | Requerimiento | Métrica de aceptación |
| --- | --- | --- | --- |
| RNF-01 | Latencia de voz | Tiempo desde que el usuario termina de hablar hasta que empieza la respuesta de voz. | p50 ≤ 1.0 s, p95 ≤ 1.5 s |
| RNF-02 | Latencia de voz | Detención de la voz de la IA cuando el usuario interrumpe (barge-in). | ≤ 300 ms |
| RNF-03 | Precisión | Exactitud de la transcripción en español latino en voz baja / susurro. | WER ≤ 15 % en set de prueba propio |
| RNF-04 | Precisión | Falsos positivos de VAD por ronquidos, ventilador o ruido de fondo. | ≤ 1 respuesta indebida por cada 8 h de sesión |
| RNF-05 | Rendimiento | Carga inicial de la app en 4G. | LCP ≤ 2.5 s |
| RNF-06 | Rendimiento | Consumo de batería en sesión de 8 h con pantalla en mínimo brillo. | ≤ 25 % en un equipo de gama media |
| RNF-07 | Disponibilidad | Disponibilidad del backend y del canal de voz en horario nocturno (22:00–08:00). | ≥ 99.5 % mensual |
| RNF-08 | Resiliencia | Si se cae la conexión a mitad de sesión, la guía continúa con audio pre-generado y se reconecta sola. | Reconexión ≤ 10 s, sin corte de audio |
| RNF-09 | Usabilidad nocturna | Interfaz oscura sin blancos, botones de al menos 64 px y brillo mínimo automático en sesión. | Validado en pruebas con 5 usuarios |
| RNF-10 | Accesibilidad | Cumplimiento WCAG 2.2 nivel AA en pantallas fuera de sesión. | Auditoría Lighthouse ≥ 90 |
| RNF-11 | Compatibilidad | Funciona en las 2 últimas versiones de Chrome, Safari iOS, Edge y Firefox. | Matriz de pruebas aprobada |
| RNF-12 | Escalabilidad | Soporta sesiones de voz concurrentes sin degradar latencia. | 500 sesiones simultáneas en la v1 |
| RNF-13 | Costo | Costo de APIs de IA por sesión nocturna promedio. | ≤ USD 0.15 por sesión |
| RNF-14 | Mantenibilidad | Código en TypeScript con pruebas unitarias en lógica crítica. | Cobertura ≥ 70 % en módulos de sesión |
| RNF-15 | Idioma | Interfaz y voz en español (México) en la v1, preparada para i18n. | Textos externalizados al 100 % |

## 5. Seguridad, privacidad y bienestar

La app escucha a la gente mientras duerme, así que la privacidad del audio y la seguridad emocional son requisitos de primer nivel, no extras.

### 5.1 Privacidad del audio

| ID | Requerimiento |
| --- | --- |
| SEG-01 | El VAD corre en el dispositivo; solo se envía audio al servidor cuando se detecta voz, nunca un stream continuo de toda la noche. |
| SEG-02 | Por defecto el audio crudo no se guarda: se descarta después de transcribirse. Guardar audio es opt-in. |
| SEG-03 | Las transcripciones de habla dormida se marcan como privadas y no se usan para personalizar sin permiso explícito. |
| SEG-04 | Consentimiento explícito y separado para: micrófono en sesión, guardar audio y usar datos para mejorar el modelo. |
| SEG-05 | Aviso de privacidad conforme a la LFPDPPP, con derechos ARCO accesibles desde la app. |
| SEG-06 | Los proveedores de IA se configuran sin retención de datos para entrenamiento (zero data retention cuando exista). |

### 5.2 Seguridad técnica

| ID | Requerimiento |
| --- | --- |
| SEG-07 | Todo el tráfico va por HTTPS/WSS con TLS 1.2+. |
| SEG-08 | Diario y transcripciones cifrados en reposo (AES-256). |
| SEG-09 | Las llaves de APIs de IA nunca llegan al cliente; el navegador usa tokens efímeros emitidos por el backend. |
| SEG-10 | Reglas de acceso por usuario en la base de datos: nadie lee el diario de otro, incluidos los admins (solo métricas agregadas). |
| SEG-11 | Rate limiting por usuario y límite de minutos de voz por día para evitar abuso y costos. |

### 5.3 Bienestar y límites del producto

| ID | Requerimiento |
| --- | --- |
| BIE-01 | Aviso en el onboarding: la app no es médica; quien tenga trastornos del sueño, epilepsia, trastornos psicóticos o esté embarazada debe consultar a un profesional antes de usar WBTB o WILD. |
| BIE-02 | Protocolo de calma (RF-23): respiración guiada, recordatorio de que la parálisis del sueño es temporal e inofensiva, y opción de despertar con luz y sonido. |
| BIE-03 | El LLM opera con un prompt de sistema que le impide dar diagnósticos, recomendar sustancias o suplementos para inducir sueños, o interpretar sueños como predicciones. |
| BIE-04 | Si el usuario expresa crisis emocional o ideas de hacerse daño, la IA deja la guía, responde con calma y muestra líneas de ayuda (ej. Línea de la Vida 800 911 2000 en México). |
| BIE-05 | Límite de WBTB a un máximo configurable de noches por semana (por defecto 3) para no afectar la calidad del descanso. |
| BIE-06 | El usuario puede desactivar la escucha activa en cualquier momento y la sesión sigue funcionando sin ella. |

## 6. Interfaces externas y arquitectura propuesta

La arquitectura detecta voz en el dispositivo y solo entonces abre el ciclo STT → IA → TTS, lo que cuida privacidad, batería y costo.

El VAD filtra silencio y ruido en el celular; el orquestador decide si responder, ajustar la guía o solo registrar el evento, y la respuesta vuelve como audio en streaming.

### 6.1 Interfaces de usuario

Inicio: próxima sesión, racha y botón grande "Grabar sueño".

Diario: lista y detalle de sueños con etiquetas y dream signs.

Configurar sesión: técnica, duración, voz, sonido ambiental, escucha activa on/off.

Sesión en curso: pantalla casi negra, indicador de micrófono, gestos grandes para pausar/terminar.

Progreso: gráficas semanales y recomendación de la IA.

Configuración y privacidad: consentimientos, recordatorios, exportar/borrar datos.

### 6.2 Stack sugerido

| Capa | Tecnología | Motivo |
| --- | --- | --- |
| Frontend | Next.js + React + TypeScript, Tailwind, PWA con Service Worker | Stack que ya dominas; instalable en el celular |
| VAD en dispositivo | Silero VAD en WebAssembly (ej. librería vad-web) | Detecta voz sin mandar audio al servidor |
| Transporte de voz | WebRTC o WebSocket (WSS) con audio Opus/PCM | Baja latencia y streaming bidireccional |
| Auth y datos | Firebase Auth, Firestore, Cloud Storage | Reglas de seguridad por usuario, tiempo real |
| Lógica de servidor | Route Handlers de Next.js o Cloud Functions / Cloud Run | Emite tokens efímeros y orquesta la IA |
| Notificaciones | Firebase Cloud Messaging + Web Push | Chequeos de realidad y alarmas |
| Observabilidad | Sentry + logs de latencia y costo por sesión | Medir RNF-01, 04 y 13 |

### 6.3 Opciones para el canal de voz (decidir en Fase 0)

| Opción | Cómo funciona | A favor | En contra |
| --- | --- | --- | --- |
| A. API realtime voz a voz | Un solo modelo recibe audio y devuelve audio (ej. APIs realtime de OpenAI o Gemini Live) | Menor latencia, barge-in nativo, menos código | Costo por minuto más alto, menos control sobre la voz |
| B. Pipeline separado | STT en streaming + LLM de texto + TTS en streaming (proveedores intercambiables) | Más control de voz y costos, se puede cambiar cada pieza | Más latencia acumulada y más integración |

Recomendación: prototipar ambas en la Fase 0 y elegir con datos reales de latencia (RNF-01) y costo (RNF-13).

### 6.4 API interna (borrador)

| Método | Ruta | Uso |
| --- | --- | --- |
| POST | /api/session | Crea una sesión, genera el guion y devuelve un token efímero de voz |
| WSS | /api/session/:id/voice | Canal de audio bidireccional durante la sesión |
| POST | /api/session/:id/events | Registra eventos (habla dormida, comandos, estado) |
| POST | /api/dreams | Crea una entrada del diario a partir de audio o texto |
| GET | /api/stats | Estadísticas de progreso del usuario |
| DELETE | /api/me | Borra cuenta y todos los datos |

## 7. Casos de uso y modelo de datos

### 7.1 Casos de uso principales

CU-01 — Registrar un sueño al despertar

Actor: usuario. Precondición: sesión iniciada.

Flujo: 1) toca "Grabar sueño" en la pantalla oscura; 2) narra el sueño; 3) el sistema transcribe; 4) la IA propone título, etiquetas y dream signs; 5) el usuario confirma o edita y marca si fue lúcido.

Alternativo: sin conexión, el audio se guarda local y se procesa al reconectar.

CU-02 — Sesión MILD guiada con escucha activa

Actor: usuario. Precondición: permiso de micrófono y consentimiento de escucha.

Flujo: 1) elige MILD y 20 min; 2) la IA genera el guion con sus dream signs; 3) la voz narra mientras baja el volumen; 4) el usuario susurra "más despacio"; 5) la IA responde "claro" en voz baja y reduce el ritmo; 6) la voz se desvanece; 7) el sistema queda escuchando en modo pasivo hasta la hora de alarma.

Alternativo A: el usuario dice "no puedo dormir" → la IA propone cambiar a SSILD o a relajación corporal.

Alternativo B: se detecta habla dormida → no se responde, solo se registra en la bitácora.

CU-03 — Despertar WBTB e inducción WILD

Flujo: 1) alarma suave a las 5 h; 2) la IA saluda en voz baja y pide al usuario contar su último sueño; 3) vigilia de 15 min con preguntas breves; 4) inicia WILD; 5) si el usuario reporta parálisis del sueño o miedo, se activa el protocolo de calma (BIE-02).

CU-04 — Recibir y completar un chequeo de realidad

Flujo: 1) llega notificación "¿Estás soñando? Tapa tu nariz e intenta respirar"; 2) el usuario lo hace y toca "Hecho"; 3) se suma a sus estadísticas.

### 7.2 Modelo de datos (entidades principales)

| Entidad | Campos clave | Relación |
| --- | --- | --- |
| Usuario | id, email, nombre, zona horaria, nivel, consentimientos, preferencias de voz | 1 a N con Sueño, Sesión, Recordatorio |
| Sueño | id, usuarioId, fecha, texto, resumen, emociones[], etiquetas[], esLúcido, nivelLucidez, nivelControl, audioUrl? | N a M con DreamSign |
| DreamSign | id, usuarioId, nombre, categoría (lugar, persona, acción, objeto), apariciones | N a M con Sueño |
| Sesión | id, usuarioId, técnica, inicio, fin, duraciónGuion, resultado, costoEstimado | 1 a N con EventoSesión |
| EventoSesión | id, sesiónId, hora, tipo (pregunta, comando, estado, habla dormida, ruido), transcripción, respuestaIA | Pertenece a Sesión |
| Recordatorio | id, usuarioId, horaInicio, horaFin, cantidad, activo | Pertenece a Usuario |
| GuionBase | id, técnica, versión, promptSistema, textoSeguridad | Usado por Sesión |

## 8. Priorización, criterios de aceptación y roadmap

### 8.1 MoSCoW

| Categoría | Requerimientos |
| --- | --- |
| Must (MVP) | RF-01, 02, 04, 05, 06, 09, 11–15, 17–23, 25–28; SEG-01–11; BIE-01–06 |
| Should | RF-03, 07, 08, 24, 29, 30, 32, 35, 36 |
| Could | RF-10, 16, 31, 33, 34 |
| Won't (v1) | Wearables/EEG, app nativa, modo multijugador o sueños compartidos, interpretación simbólica de sueños |

### 8.2 Criterios de aceptación del MVP

Un usuario nuevo completa onboarding y su primera sesión MILD en menos de 5 min.

En 20 sesiones de prueba, la IA responde correctamente a comandos de voz ("para", "más lento", "repite") en al menos 90 % de los casos.

Durante 8 h de grabación con ronquidos y ventilador, la IA no responde a ruido más de 1 vez (RNF-04).

La latencia de respuesta cumple RNF-01 en 4G y Wi-Fi.

Ningún audio crudo queda almacenado sin el opt-in del usuario (verificado en BD y en logs del proveedor).

El protocolo de calma se activa en las 10 frases de prueba de ansiedad/parálisis.

Exportar y borrar cuenta elimina todos los datos del usuario en menos de 24 h.

### 8.3 Roadmap por fases

Fase 0 — Prototipo de voz (2 semanas): loop STT → LLM → TTS con VAD y barge-in en una página; medir latencia y costo real.

Fase 1 — MVP (6 semanas): cuentas, diario por voz, sesiones MILD y WBTB, escucha activa, protocolo de seguridad, PWA instalable.

Fase 2 — Personalización (4 semanas): dream signs con IA, chequeos de realidad, estadísticas, WILD y SSILD.

Fase 3 — Escala y monetización (4 semanas): panel admin, plan premium (más minutos de voz, voces extra), modo offline, pruebas de carga.

### 8.4 Preguntas abiertas

¿Modelo de negocio: freemium con minutos de voz limitados o suscripción desde el inicio?

¿Proveedor de voz: API realtime todo-en-uno o pipeline separado STT/LLM/TTS? (ver sección 6)
