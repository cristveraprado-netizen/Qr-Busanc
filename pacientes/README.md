# Sistema de Gestión de Pacientes — MVP V1

Aplicación web para la gestión de una consulta psicológica particular, inspirada
en las funciones de Cuadrado.cl. Reemplaza el manejo de calendario, control de
pagos, fichas clínicas y recordatorios.

Es una aplicación **100% de navegador** (HTML + CSS + JavaScript, sin backend).
Los datos se guardan localmente en el navegador mediante `localStorage`, por lo
que funciona de inmediato al abrir `index.html`, tanto en computador como en
celular.

## Cómo usarla

1. Abrir `pacientes/index.html` en el navegador (o publicarla en cualquier
   hosting estático, por ejemplo GitHub Pages).
2. La primera vez se cargan algunos datos de ejemplo para mostrar el
   funcionamiento. Se pueden editar o eliminar libremente.

## Qué incluye esta versión (MVP V1)

### 📅 Calendario
- Vistas intercambiables **día / semana / mes**, con la **vista mensual como
  principal** (predeterminada al abrir).
- Cada día muestra los pacientes agendados.
- Código de color por estado de pago:
  - 🟢 **Verde** = el paciente ya pagó la sesión.
  - 🔴 **Rojo** = pago pendiente.
- Click en una cita → abre el detalle (paciente, hora, monto, estado de pago,
  notas y recordatorios).

### 👥 Fichas de pacientes
Ficha completa con: nombre, correo, teléfono, dirección, indicador de menor de
edad, nombre/contacto de padres o apoderado, notas y **historial de sesiones**
(fechas, notas clínicas y estado de pago de cada una).

### 💳 Pagos
- Registro **manual** de pago asociado a cada sesión (marcar pagado / no pagado,
  con fecha y método).
- Resumen de recaudado, por cobrar y **liquidación de la semana** consolidada
  para la transferencia de los **miércoles**.
- Marca manual de boleta emitida.

### ⏰ Recordatorios
- Hasta **3 recordatorios configurables por cita**, cada uno con tiempo de
  anticipación (24h, 12h, 4h, 2h, 1h, 30m) y canal (correo o WhatsApp).
- En esta versión los recordatorios se **configuran y quedan registrados** en la
  cita. El envío automático por correo se conecta en la fase de integración
  (ver más abajo).

## Roadmap — Fase 2 (V2)

Las siguientes funciones requieren integraciones reguladas / servidor y quedan
para una segunda etapa (tal como se indica en la especificación):

- **Pasarela de pago real** (Flow, Webpay) y recaudación consolidada.
- **Boleta de honorarios electrónica automática** vía integración con el SII, con
  notificación por correo al paciente.
- **Envío automático de recordatorios**: correo (SMTP/servicio) y **WhatsApp**
  vía WhatsApp Business API (por ejemplo Twilio).
- **Liquidación semanal automatizada** de los miércoles.

Estas funciones necesitan un backend y credenciales de los proveedores; el
front-end actual ya deja la información estructurada (montos, estados, canales
y tiempos de recordatorio) lista para conectarse.

## Estructura

```
pacientes/
├── index.html   Estructura y contenedores de la interfaz
├── styles.css   Estilos (responsive, uso desde celular)
├── app.js       Lógica: calendario, pacientes, pagos, recordatorios y persistencia
└── README.md    Este archivo
```

## Nota sobre los datos
Al ser almacenamiento local del navegador, los datos viven en el dispositivo y
navegador donde se usa la app. Para uso multi-dispositivo o respaldo en la nube
se requiere el backend de la Fase 2.
