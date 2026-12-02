# Configuración de Amazon SNS — EcoRAEE Cloud (Parte IV Opcional)

Amazon SNS (Simple Notification Service) permite notificar en tiempo real a los administradores y técnicos ambientales sobre eventos críticos en la cadena de trazabilidad de RAEE (ej. registro de dispositivos, cambio de estados, alertas de materiales peligrosos o baterías infladas).

---

## 1. Crear el Topic en AWS SNS

1. Ingrese a la consola de **Amazon SNS** en la región deseada (ej. `us-east-1`).
2. En el menú lateral, seleccione **Temas (Topics)** y haga clic en **Crear un tema (Create topic)**.
3. Configuración del tema:
   - **Tipo**: Estándar (Standard).
   - **Nombre**: `EcoRAEE-Alertas-Eventos`
   - **Nombre para mostrar (Display name)**: `EcoRAEE`
4. Haga clic en **Crear tema (Create topic)**.
5. Copie el **ARN del Tema**, el cual tendrá un formato como:
   `arn:aws:sns:us-east-1:123456789012:EcoRAEE-Alertas-Eventos`

---

## 2. Crear una Suscripción (Recibir Notificaciones por Correo)

1. Dentro del tema recién creado, haga clic en la pestaña **Suscripciones (Subscriptions)** -> **Crear suscripción (Create subscription)**.
2. Configuración:
   - **Protocolo**: `Correo electrónico (Email)`.
   - **Punto de enlace (Endpoint)**: Su correo electrónico (ej. `estudiante@universidad.edu`).
3. Haga clic en **Crear suscripción**.
4. **IMPORTANTE**: Revise su bandeja de entrada (y la carpeta de spam), abra el correo de *AWS Notifications* y haga clic en el enlace **Confirm subscription**.
   *(El estado en la consola cambiará de `PendingConfirmation` a `Confirmed`)*.

---

## 3. Vincular con el Backend en Amazon EC2

En su instancia EC2, edite el archivo `.env` o la variable de entorno:
```bash
AWS_SNS_TOPIC_ARN=arn:aws:sns:us-east-1:123456789012:EcoRAEE-Alertas-Eventos
```
Reinicie el servicio:
```bash
sudo systemctl restart ecoraee.service
```

---

## 4. Demostración para el Video de 5 Minutos

1. Abra la aplicación EcoRAEE Cloud en el navegador.
2. Vaya a **Inventario & Alertas** -> Haga clic en **Nueva Alerta** -> Ingrese:
   - Nombre: `Batería sobrecalentada detectada en lote de laptops`
   - Tipo: `Material Peligroso`
3. Al registrar la alerta, el backend en EC2 publicará automáticamente el mensaje en el Topic SNS.
4. Muestre en el video cómo llega inmediatamente el correo electrónico de AWS con el asunto `⚠️ ALERTA AMBIENTAL RAEE`.
