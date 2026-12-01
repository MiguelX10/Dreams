import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Aviso de privacidad" };

/**
 * Aviso de privacidad integral (LFPDPPP) y derechos ARCO (SEG-05).
 * IMPORTANTE: antes de publicar, completar los datos del responsable marcados con [ ].
 */
export default function PrivacidadPage() {
  return (
    <main className="mx-auto w-full max-w-2xl p-6 leading-relaxed">
      <h1 className="mb-4 text-3xl font-semibold">Aviso de privacidad</h1>
      <p className="mb-6 text-sm text-muted">Última actualización: 1 de diciembre de 2026.</p>

      <h2 className="mt-6 mb-2 text-xl font-medium">1. Responsable</h2>
      <p>
        [Nombre del responsable], con domicilio en [domicilio], es responsable del tratamiento de tus datos personales
        en Oneiro, conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP).
        Contacto de privacidad: [correo de privacidad].
      </p>

      <h2 className="mt-6 mb-2 text-xl font-medium">2. Datos que tratamos</h2>
      <ul className="list-disc pl-6">
        <li>Identificación y contacto: nombre o apodo y el correo de tu cuenta de Google (no recibimos tu contraseña).</li>
        <li>Hábitos de sueño: horarios, frecuencia de recuerdo, experiencia y objetivos.</li>
        <li>Contenido del diario: texto de tus sueños, etiquetas y emociones.</li>
        <li>
          Voz: fragmentos de audio <strong>solo cuando el detector local identifica voz</strong> durante una sesión o al
          grabar un sueño. Por defecto el audio se borra en cuanto se transcribe.
        </li>
        <li>Datos técnicos: registros de seguridad, uso agregado y costos por sesión, sin contenido personal.</li>
      </ul>
      <p className="mt-2">
        Algunos datos (como hábitos de sueño y emociones) pueden considerarse <strong>datos sensibles</strong>. Los tratamos
        solo con tu consentimiento expreso, que otorgas al crear tu perfil y que puedes retirar en cualquier momento.
      </p>

      <h2 className="mt-6 mb-2 text-xl font-medium">3. Finalidades</h2>
      <p>Primarias: prestar el servicio de guía de sueños, llevar tu diario, generar guiones personalizados y mostrar tu progreso.</p>
      <p className="mt-2">
        Secundaria (opcional): usar datos anonimizados para mejorar el producto. Solo si lo activas en Ajustes.
      </p>

      <h2 className="mt-6 mb-2 text-xl font-medium">4. Cómo protegemos tus datos</h2>
      <ul className="list-disc pl-6">
        <li>Todo el tráfico va cifrado (HTTPS/TLS 1.2+).</li>
        <li>Tu diario y transcripciones se cifran con AES-256 con una llave por usuario; nadie del equipo puede leerlos.</li>
        <li>El micrófono nunca envía un stream continuo de la noche.</li>
        <li>Las llaves de los servicios de IA nunca llegan a tu navegador.</li>
      </ul>

      <h2 className="mt-6 mb-2 text-xl font-medium">5. Transferencias y encargados</h2>
      <p>
        Usamos Google Firebase (autenticación y base de datos) como encargado. Para la inteligencia artificial, Oneiro
        funciona en <strong>modo privado</strong>: la voz del guía y el reconocimiento de tu voz ocurren en tu propio
        dispositivo, y tu diario se analiza en nuestro servidor. Al proveedor de IA (Google Gemini) solo le enviamos datos
        genéricos, como la técnica y la duración de la sesión, nunca tu nombre, tus sueños ni tu voz.
      </p>
      <p className="mt-2">No vendemos ni compartimos tus datos con terceros para publicidad.</p>
      <p className="mt-2">Oneiro es solo para personas mayores de 18 años.</p>

      <h2 className="mt-6 mb-2 text-xl font-medium">6. Derechos ARCO y revocación</h2>
      <p>Puedes ejercer tus derechos de Acceso, Rectificación, Cancelación y Oposición directamente en la app:</p>
      <ul className="list-disc pl-6">
        <li>
          <strong>Acceso:</strong> Ajustes → Exportar mis datos (archivo JSON con todo lo que guardamos).
        </li>
        <li>
          <strong>Rectificación:</strong> edita tu perfil y cada sueño desde la app.
        </li>
        <li>
          <strong>Cancelación:</strong> Ajustes → Borrar mi cuenta. Se elimina todo en menos de 24 horas.
        </li>
        <li>
          <strong>Oposición y revocación:</strong> desactiva cualquier consentimiento en Ajustes.
        </li>
      </ul>
      <p className="mt-2">
        También puedes escribir a [correo de privacidad]. Responderemos en un máximo de 20 días hábiles, como marca la ley.
      </p>

      <h2 className="mt-6 mb-2 text-xl font-medium">7. Cambios</h2>
      <p>Te avisaremos dentro de la app de cualquier cambio a este aviso.</p>

      <p className="mt-8">
        <Link href="/" className="underline">
          Volver
        </Link>
      </p>
    </main>
  );
}
