# Dependencias del Proyecto — VacuniKids

Este documento detalla los requisitos del entorno, las dependencias de paquetes y los módulos utilizados por el proyecto **VacuniKids** (Sistema de Información II — UNERG).

---

## 1. Requisitos del Entorno

| Herramienta | Versión mínima recomendada | Propósito |
| :--- | :--- | :--- |
| **Node.js** | `v18.0.0` o superior (recomendado **LTS**) | Entorno de ejecución del backend, soporte nativo de ES Modules (`import`/`export`), `fetch` y `node:test`. |
| **npm** | `v9.0.0` o superior (incluido con Node.js) | Gestor de paquetes para instalar dependencias y ejecutar scripts del proyecto. |
| **Git** | Cualquier versión reciente | Control de versiones del repositorio grupal. |
| **Navegador web** | Chrome, Edge, Firefox o Safari actualizado | Ejecución del frontend modular basado en ES Modules (`<script type="module">`). |

---

## 2. Dependencias de Producción (`npm`)

Definidas en [`package.json`](./package.json) e instalables mediante `npm install`:

| Paquete | Versión | Uso en el proyecto |
| :--- | :--- | :--- |
| **`express`** | `^4.21.2` | Framework HTTP para el servidor backend, rutas REST (`/api/auth/*`), middlewares y entrega de archivos estáticos desde `public/`. |

---

## 3. Módulos Nativos de Node.js (Sin instalación adicional)

El proyecto aprovecha módulos integrados en Node.js para reducir dependencias externas innecesarias:

| Módulo nativo | Uso en el proyecto |
| :--- | :--- |
| **`node:crypto`** | Cifrado seguro de contraseñas (`scrypt` + salt aleatorio + `timingSafeEqual`), firma y verificación de tokens de sesión (HMAC-SHA256) y generación de IDs (`randomUUID`). |
| **`node:fs/promises`** | Persistencia asíncrona en archivo local (`data/users.json`) dentro de `JsonUserRepository`. |
| **`node:path`** / **`node:url`** | Manejo seguro de rutas de archivos entre Linux, macOS y Windows. |
| **`node:util`** | Conversión de `crypto.scrypt` a promesas mediante `promisify`. |
| **`node:test`** / **`node:assert/strict`** | Ejecución de pruebas unitarias e integración sin frameworks externos (`npm test`). |

---

## 4. Recursos Externos del Frontend

| Recurso | Origen | Nota |
| :--- | :--- | :--- |
| **Plus Jakarta Sans** | Google Fonts (`https://fonts.googleapis.com`) | Tipografía principal de la interfaz. Si no hay conexión a internet, CSS aplica fuentes del sistema como respaldo automáticamente. |

---

## 5. Instalación rápida

### Instalar Node.js (si no está instalado)
- **Linux / macOS (recomendado con `nvm`):**
  ```bash
  curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
  source ~/.bashrc
  nvm install --lts
  ```
- **Windows:** Descargar el instalador **LTS** desde https://nodejs.org/

### Instalar dependencias del proyecto y ejecutar
```bash
npm install
npm start
```

Para verificar que todo funcione correctamente:
```bash
npm test
```
