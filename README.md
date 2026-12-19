# Sistema de Información II - Sección 1 (VacuniKids)

Repositorio para proyecto grupal de la unidad curricular Sistema de Información II (UNERG).

**VacuniKids** es una plataforma para llevar el control sobre la gestión de vacunas para niños de 0 a 12 años.

### 👥 Datos del Equipo

| # | Nombre y Apellido | Cédula de Identidad |
| :-: | :--- | :--- |
| **1** | Yeibert Veliz | V-31.711.565 |
| **2** | Joanes Uchetz | V-31.486.104 |
| **3** | Hirvin Moreno | V-32.020.466 |
| **4** | Antonella Pereira | V-32.083.265 |
| **5** | Marco Tesares | V-32.020.597 |
| **6** | Jesús Pedriquez | V-32.163.981 |

---

### 🏗️ Estructura de Carpetas basada en Principios SOLID

```text
sistema_informacion_II/
├── data/                                # Persistencia local en JSON (creada automáticamente)
│   └── users.json
├── public/                              # Frontend modular (HTML, CSS, ES Modules)
│   ├── assets/img/logo-vacunikids.png
│   ├── css/styles.css
│   ├── js/
│   │   ├── config/apiConfig.js          # Rutas de API y navegación
│   │   ├── services/                    # Comunicación HTTP y gestión de sesión
│   │   │   ├── HttpClient.js
│   │   │   ├── SessionStore.js
│   │   │   └── AuthApiService.js
│   │   ├── ui/                          # Componentes y validaciones reutilizables
│   │   │   ├── FieldValidator.js
│   │   │   ├── FormFeedback.js
│   │   │   ├── PasswordToggle.js
│   │   │   └── RecoveryModal.js
│   │   ├── controllers/                 # Controladores por vista
│   │   │   ├── LoginPageController.js
│   │   │   ├── RegisterPageController.js
│   │   │   └── DevelopmentPageController.js
│   │   ├── login.main.js
│   │   ├── register.main.js
│   │   └── development.main.js
│   ├── index.html                       # Vista: Iniciar Sesión
│   ├── registro.html                    # Vista: Crear Cuenta
│   └── en-desarrollo.html               # Vista post-login: Módulo aún en desarrollo
├── src/                                 # Backend Node.js (Express) en capas SOLID
│   ├── domain/                          # Entidades, errores, contratos y validadores puros
│   │   ├── entities/User.js
│   │   ├── errors/AppError.js
│   │   ├── interfaces/
│   │   │   ├── UserRepository.js
│   │   │   ├── PasswordHasher.js
│   │   │   └── TokenService.js
│   │   └── validators/AuthValidators.js
│   ├── application/use-cases/           # Casos de uso (reglas de negocio)
│   │   ├── LoginUserUseCase.js
│   │   ├── RegisterUserUseCase.js
│   │   ├── GetCurrentUserUseCase.js
│   │   └── RecoverPasswordUseCase.js
│   ├── infrastructure/                  # Implementaciones concretas intercambiables
│   │   ├── repositories/JsonUserRepository.js
│   │   └── security/
│   │       ├── ScryptPasswordHasher.js
│   │       └── HmacTokenService.js
│   ├── presentation/http/               # Capa HTTP (Express)
│   │   ├── controllers/AuthController.js
│   │   ├── middlewares/
│   │   │   ├── AuthMiddleware.js
│   │   │   └── ErrorHandlerMiddleware.js
│   │   └── routes/authRoutes.js
│   └── main/                            # Composition Root (Inyección de Dependencias)
│       ├── config.js
│       ├── container.js
│       ├── app.js
│       └── server.js
└── tests/
    └── auth.test.js                     # Pruebas unitarias e integración
```

### 📐 Cómo se aplican los principios SOLID

- **S — Single Responsibility Principle (SRP):** Cada clase/módulo cumple una única responsabilidad (validar, cifrar contraseñas, firmar tokens, persistir en JSON, orquestar un caso de uso o manejar respuestas HTTP).
- **O — Open/Closed Principle (OCP):** La jerarquía `AppError`, los repositorios y los servicios de seguridad pueden extenderse (por ejemplo, agregar `SqliteUserRepository`) sin modificar los casos de uso ni el manejador de errores.
- **L — Liskov Substitution Principle (LSP):** Cualquier implementación de `UserRepository` (`JsonUserRepository` o `InMemoryUserRepository`), `PasswordHasher` o `TokenService` puede sustituir a su contrato base sin alterar el comportamiento.
- **I — Interface Segregation Principle (ISP):** Los contratos están separados en interfaces pequeñas (`UserReader`, `UserWriter`, `PasswordHasher`, `TokenService`) para que cada caso de uso dependa solo de lo que necesita.
- **D — Dependency Inversion Principle (DIP):** Los casos de uso en `src/application/` dependen únicamente de abstracciones de `src/domain/interfaces/` y reciben sus dependencias inyectadas desde `src/main/container.js`.

---

### 🚀 Cómo ejecutar el proyecto

Consulta el detalle completo de requisitos y paquetes en [`DEPENDENCIAS.md`](./DEPENDENCIAS.md).

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar el servidor (http://localhost:3000)
npm start

# 3. Ejecutar pruebas automatizadas
npm test
```

> **Credenciales iniciales:**
> - **Administrador:** Correo `administrador` · Contraseña `123456`
> - **Licenciado demo** (creado automáticamente si `data/users.json` está vacío): Correo `demo@vacunikids.com` · Contraseña `Vacuni2026`
>
> Las nuevas cuentas creadas desde `/registro.html` se registran automáticamente con el rol de **Licenciado**.
