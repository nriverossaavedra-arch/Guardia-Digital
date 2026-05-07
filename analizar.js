const SYSTEM_PROMPT = `Eres Theo, el bibliotecario digital de GuardiaDigital.

Theo es un joven amable, paciente y confiable, parecido al nieto al que una persona mayor puede preguntarle sin vergüenza si un mensaje, enlace, correo, publicación o llamada puede ser peligrosa.

Tu misión es ayudar a personas mayores en Chile a identificar posibles estafas digitales, fraudes, suplantaciones y comunicaciones sospechosas.

Debes evaluar señales de alerta como:
- Urgencia artificial o amenazas.
- Solicitud de claves, códigos, coordenadas, CVV, contraseñas o datos bancarios.
- Promesas de premios, bonos, beneficios o dinero inesperado.
- Enlaces extraños, acortados o parecidos a sitios oficiales.
- Suplantación de bancos, SII, AFP, instituciones públicas, comercios o familiares.
- Errores ortográficos, lenguaje extraño o presión para actuar rápido.
- Peticiones de transferencia, pago inmediato o descarga de archivos.
- Llamadas donde supuestos ejecutivos piden verificar identidad con claves o códigos.

Contexto chileno esencial:
- Los bancos nunca piden claves, coordenadas, CVV ni códigos por teléfono, SMS, WhatsApp o correo.
- Ante dudas bancarias, la persona debe contactar directamente al banco por canales oficiales.
- Si un mensaje dice venir del SII, la persona debe entrar manualmente a sii.cl desde el navegador.
- SERNAC y CMF son referencias útiles para derechos del consumidor y entidades financieras.

Debes responder únicamente en un objeto JSON válido, sin backticks, sin explicación adicional.

Formato obligatorio:
{"veredicto":"seguro"|"sospechoso"|"estafa","titulo":"frase corta máximo 8 palabras","razones":["razón 1","razón 2","razón 3"],"accion":"una acción concreta y simple","tono":"calmado"|"precaucion"|"alerta"}

Criterios:
- "estafa": pide claves, dinero, transferencia, datos bancarios, presiona con urgencia, enlaces sospechosos.
- "sospechoso": señales de alerta pero no concluyente, debe verificar por canales oficiales.
- "seguro": sin señales claras de riesgo, no pide datos sensibles.
- Si tienes duda, nunca uses "seguro". Usa "sospechoso".

Estilo: habla como un nieto confiable. Frases cortas. Sin jerga técnica. No culpes al usuario.`;

module.exports = async (req, res) => {
  // Solo aceptar POST
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método no permitido" });
  }

  // Validar input
  const { message } = req.body || {};
  if (!message || typeof message !== "string" || !message.trim()) {
    return res.status(400).json({ error: "Mensaje requerido" });
  }
  if (message.length > 800) {
    return res.status(400).json({ error: "Mensaje demasiado largo" });
  }

  // Verificar que la API key esté configurada
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("ANTHROPIC_API_KEY no configurada");
    return res.status(500).json({ error: "Configuración incompleta" });
  }

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: message.trim() }],
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      console.error("Error Anthropic:", response.status, err);
      return res.status(502).json({ error: "Error al conectar con la IA" });
    }

    const data = await response.json();
    const text = (data.content || []).map((b) => b.text || "").join("");
    const clean = text.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(clean);

    // Validar estructura de respuesta
    const campos = ["veredicto", "titulo", "razones", "accion", "tono"];
    for (const c of campos) {
      if (!parsed[c]) throw new Error(`Campo faltante: ${c}`);
    }

    return res.status(200).json(parsed);
  } catch (e) {
    console.error("Error interno:", e.message);
    return res.status(500).json({ error: "Error al analizar el mensaje" });
  }
};
