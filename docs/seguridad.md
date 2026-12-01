# Seguridad de Oneiro

Oneiro escucha a la gente mientras duerme y guarda su diario de sueños. La seguridad se diseñó en capas: si una falla, la siguiente sigue protegiendo los datos.

## 1. Qué protege el código

| Amenaza | Defensa | Dónde |
| --- | --- | --- |
| XSS (inyección de scripts) | CSP estricta con nonce por petición y `strict-dynamic`; sin `unsafe-inline` ni `unsafe-eval` en producción; React escapa todo el texto | `proxy.ts`, `lib/security/csp.ts` |
| Clickjacking | `frame-ancestors 'none'` + `X-Frame-Options: DENY` | `next.config.ts` |
| Robo de sesión por HTTP | HSTS 2 años con preload, `upgrade-insecure-requests` | `next.config.ts` |
| CSRF | Validación de `Origin` / `Sec-Fetch-Site` en toda petición que modifica datos; tokens en `Authorization`, no en cookies | `lib/security/http.ts` |
| Suplantación / tokens robados | ID token de Firebase verificado en CADA petición con revisión de revocación; correo verificado obligatorio; App Check opcional | `lib/security/auth.ts` |
| Bots y scripts fuera de la app | Firebase App Check con reCAPTCHA Enterprise (`APP_CHECK_ENFORCE=true`) | `lib/firebase/client.ts`, `lib/security/auth.ts` |
| Acceso a datos de otro usuario (IDOR) | Todas las consultas parten de `usuarios/{uid del token}`; IDs validados con regex | `lib/server/repo.ts` |
| Escritura directa a la base | Reglas de Firestore/Storage niegan TODA escritura del cliente; solo la API (Admin SDK) escribe | `firestore.rules`, `storage.rules` |
| Lectura del diario por admins o por una filtración | Cifrado AES-256-GCM en la app con llave por usuario (HKDF) y AAD uid+campo | `lib/security/crypto.ts` |
| Inyección de datos / mass assignment | Esquemas zod estrictos (rechazan campos extra), límites de longitud y tamaño (64 KB JSON, 8 MB audio) | `lib/types.ts`, `lib/security/http.ts` |
| Abuso de costos de IA / DoS por usuario | Rate limit por minuto + cuotas diarias de voz y LLM persistidas en Firestore; TTS no acepta texto libre | `lib/security/rate-limit.ts`, `app/api/voice/tts` |
| Robo de llaves de IA | Llaves solo en el servidor (`server-only`); el navegador recibe tokens efímeros de 60 s | `lib/env.ts`, `app/api/token` |
| Prompt injection | Datos del usuario en etiquetas y saneados; reglas de seguridad fijas; salida con esquema estricto | `lib/ai/claude.ts`, `lib/ai/prompts` |
| Fuga de información en errores | Errores genéricos al cliente con un ID; sin stack traces ni mensajes del proveedor | `lib/security/http.ts` |
| Enumeración de cuentas | Mensajes de login genéricos; reset de contraseña siempre responde igual | `app/entrar/page.tsx` |
| Borrado malicioso de la cuenta | Confirmación escrita + reautenticación de menos de 5 minutos verificada en el servidor | `app/api/me/route.ts` |
| Audio de la noche | VAD local; solo se envía el segmento con voz; el audio crudo se descarta salvo opt-in | `lib/voice/vad.ts`, `app/api/voice/turn` |
| Caché con datos personales | La API responde `no-store`; el service worker nunca cachea `/api`; al salir se limpian cachés | `next.config.ts`, `public/sw.js` |
| Permisos del navegador | `Permissions-Policy`: solo micrófono y wake lock del propio origen | `next.config.ts` |
| Dependencias vulnerables | `npm audit` en CI, Dependabot, override de `@grpc/grpc-js` | `.github/` |
| Secretos en el repo | `.env*` en `.gitignore`, gitleaks en CI | `.github/workflows/ci.yml` |

## 2. Lo que tienes que configurar tú (no se puede hacer desde el código)

Marca cada punto cuando lo hagas.

### Firebase (consola del proyecto `gia-dream`)

- [ ] **Desplegar reglas**: `firebase deploy --only firestore:rules,firestore:indexes,storage`. Hasta que lo hagas, el proyecto usa las reglas que tenga hoy.
- [ ] **Authentication → Settings → User actions**: activar *Email enumeration protection*.
- [ ] **Authentication → Settings → Password policy**: mínimo 10 caracteres, exigir letras y números, *Require enforcement*.
- [ ] **Authentication → Settings → Authorized domains**: deja solo tu dominio de producción (quita `localhost` en el proyecto de producción).
- [ ] **Authentication → Sign-in method**: solo Correo/contraseña y Google.
- [ ] **App Check**: registrar la app web con reCAPTCHA Enterprise, poner la llave en `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, monitorear una semana y luego *Enforce* en Firestore, Storage y Authentication; después `APP_CHECK_ENFORCE=true`.
- [ ] **Firestore**: activar *Point-in-time recovery* y respaldos diarios.
- [ ] **Usuarios y permisos (IAM)**: tú como único Owner; activa 2FA en tu cuenta de Google.
- [ ] **Google Analytics**: déjalo apagado (no se usa por privacidad).

### Google Cloud (mismo proyecto)

- [ ] **APIs y servicios → Credenciales → Browser key**: restringir por *HTTP referrers* a tu dominio y limitar a las APIs de Identity Toolkit, Token Service, Firestore, Firebase App Check y Firebase Installations.
- [ ] **Cuenta de servicio del Admin SDK**: crear una dedicada para la app, guardar su llave solo en las variables de entorno del hosting, nunca en el repo. Rotarla cada 90 días.
- [ ] **Facturación → Presupuestos**: alerta al 50 %, 90 % y 100 % del presupuesto mensual.

### Proveedores de IA

- [ ] **Anthropic** y **OpenAI**: límite de gasto mensual (plan §0), llaves separadas para desarrollo y producción.
- [ ] Solicitar *zero data retention* donde el proveedor lo ofrezca y confirmar que los datos no se usan para entrenar (SEG-06).

### Hosting (ej. Vercel)

- [ ] Variables de entorno de producción con `APP_URL` = tu dominio HTTPS.
- [ ] `DATA_ENCRYPTION_KEY` nueva y distinta a la de desarrollo (`openssl rand -base64 32`). **Si se pierde, el diario cifrado no se puede recuperar**: guárdala en un gestor de contraseñas.
- [ ] Dominio con HTTPS y, cuando esté estable, enviar a la lista de *HSTS preload*.
- [ ] Protección contra DDoS / firewall del hosting activada.

### GitHub

- [ ] **Settings → Code security**: activar *Secret scanning* y *Push protection* y *Dependabot alerts*.
- [ ] (Opcional) *Code scanning* con CodeQL: gratis si el repo es público, de pago (Advanced Security) si es privado. Al activarlo, reactiva los disparadores en `.github/workflows/codeql.yml`.
- [ ] **Branch protection en `main`**: exigir PR, revisión y que pasen los checks de CI. (En repos privados requiere GitHub Pro/Team; si no, es una regla de equipo).
- [ ] 2FA activado en tu cuenta.

## 3. Reportar una vulnerabilidad

Ver [`SECURITY.md`](../SECURITY.md).
