export const API_CONFIG = Object.freeze({
  baseUrl: "/api/auth",
  routes: Object.freeze({
    login: "/login",
    register: "/register",
    recover: "/recover",
    logout: "/logout",
    me: "/me",
  }),
  pages: Object.freeze({
    login: "/index.html",
    register: "/registro.html",
    development: "/en-desarrollo.html",
  }),
});
