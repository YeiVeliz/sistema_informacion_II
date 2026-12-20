export const API_CONFIG = Object.freeze({
  baseUrl: "/api/auth",
  licenciadoBaseUrl: "/api/licenciado",
  adminBaseUrl: "/api/admin",
  inactivityTimeoutMs: 15 * 60 * 1000, // 15 minutos de inactividad
  inactivityWarningMs: 60 * 1000, // Aviso 1 minuto antes del cierre automático
  routes: Object.freeze({
    login: "/login",
    register: "/register",
    recover: "/recover",
    logout: "/logout",
    me: "/me",
  }),
  licenciadoRoutes: Object.freeze({
    dashboard: "/dashboard",
    representatives: "/representatives",
    patients: "/patients",
    vaccinations: "/vaccinations",
  }),
  adminRoutes: Object.freeze({
    users: "/users",
    vaccines: "/vaccines",
    vaccinations: "/vaccinations",
    auditLogs: "/audit-logs",
    reports: "/reports",
    reportsCsv: "/reports/vaccinations.csv",
    backup: "/backup",
  }),
  pages: Object.freeze({
    login: "/index.html",
    register: "/registro.html",
    development: "/en-desarrollo.html",
    licenciado: "/licenciado.html",
    admin: "/admin.html",
  }),
});
