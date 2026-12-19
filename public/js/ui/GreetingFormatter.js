/**
 * Formateador de saludos y etiquetas de rol según género y rol del usuario (SRP).
 */
export const GreetingFormatter = Object.freeze({
  formatRoleLabel(user) {
    const isAdmin = user?.role === "administrador";
    const gender = (user?.gender || "").toLowerCase();

    if (isAdmin) {
      return gender === "femenino" ? "Administradora" : "Administrador";
    }

    if (gender === "femenino") return "Licenciada";
    if (gender === "masculino") return "Licenciado";
    return "Licenciado(a)";
  },

  formatWelcomeMessage(user) {
    const isAdmin = user?.role === "administrador";
    const gender = (user?.gender || "").toLowerCase();
    const displayName = (user?.fullName || user?.firstName || "").trim();

    if (isAdmin) {
      const prefix =
        gender === "femenino"
          ? "Bienvenida administradora"
          : "Bienvenido administrador";
      const hasCustomName =
        displayName &&
        !["administrador", "administradora"].includes(displayName.toLowerCase());
      return hasCustomName ? `${prefix}, ${displayName}` : prefix;
    }

    if (gender === "femenino") {
      return displayName
        ? `Bienvenida licenciada, ${displayName}`
        : "Bienvenida licenciada";
    }

    if (gender === "masculino") {
      return displayName
        ? `Bienvenido licenciado, ${displayName}`
        : "Bienvenido licenciado";
    }

    return displayName
      ? `Bienvenido(a) licenciado(a), ${displayName}`
      : "Bienvenido(a) licenciado(a)";
  },
});
