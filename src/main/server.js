import { createApp } from "./app.js";
import { config } from "./config.js";

async function bootstrap() {
  const { app, container } = createApp();

  if (config.seedDemoUser) {
    await container.seedDemoUserIfEmpty();
  } else {
    await container.ensureAdminUser();
    await container.ensureDefaultVaccines();
  }

  app.listen(config.port, () => {
    console.log(`VacuniKids ejecutándose en http://localhost:${config.port}`);
  });
}

bootstrap().catch((error) => {
  console.error("Error fatal al iniciar el servidor:", error);
  process.exit(1);
});
