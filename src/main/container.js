import crypto from "node:crypto";
import { User, USER_GENDERS, USER_ROLES } from "../domain/entities/User.js";
import { DEFAULT_VACCINE_SCHEME, Vaccine } from "../domain/entities/Vaccine.js";
import { AuditLogger } from "../application/services/AuditLogger.js";
import { LoginUserUseCase } from "../application/use-cases/LoginUserUseCase.js";
import { RegisterUserUseCase } from "../application/use-cases/RegisterUserUseCase.js";
import { GetCurrentUserUseCase } from "../application/use-cases/GetCurrentUserUseCase.js";
import { RecoverPasswordUseCase } from "../application/use-cases/RecoverPasswordUseCase.js";
import { RepresentativeUseCases } from "../application/use-cases/clinical/RepresentativeUseCases.js";
import { PatientUseCases } from "../application/use-cases/clinical/PatientUseCases.js";
import { VaccinationUseCases } from "../application/use-cases/clinical/VaccinationUseCases.js";
import { AdminUserUseCases } from "../application/use-cases/admin/AdminUserUseCases.js";
import { AdminVaccineUseCases } from "../application/use-cases/admin/AdminVaccineUseCases.js";
import { AdminVaccinationCorrectionUseCase } from "../application/use-cases/admin/AdminVaccinationCorrectionUseCase.js";
import { AdminReportsAndAuditUseCases } from "../application/use-cases/admin/AdminReportsAndAuditUseCases.js";
import { JsonUserRepository } from "../infrastructure/repositories/JsonUserRepository.js";
import { JsonRepresentativeRepository } from "../infrastructure/repositories/JsonRepresentativeRepository.js";
import { JsonPatientRepository } from "../infrastructure/repositories/JsonPatientRepository.js";
import { JsonVaccineRepository } from "../infrastructure/repositories/JsonVaccineRepository.js";
import { JsonVaccinationRepository } from "../infrastructure/repositories/JsonVaccinationRepository.js";
import { JsonAuditLogRepository } from "../infrastructure/repositories/JsonAuditLogRepository.js";
import { VaccinationCardPdfGenerator } from "../infrastructure/pdf/VaccinationCardPdfGenerator.js";
import { RelationalBackupExporter } from "../infrastructure/backup/RelationalBackupExporter.js";
import { ScryptPasswordHasher } from "../infrastructure/security/ScryptPasswordHasher.js";
import { HmacTokenService } from "../infrastructure/security/HmacTokenService.js";
import { AuthController } from "../presentation/http/controllers/AuthController.js";
import { LicenciadoController } from "../presentation/http/controllers/LicenciadoController.js";
import { AdminController } from "../presentation/http/controllers/AdminController.js";
import {
  createAuthMiddleware,
  createRequireAdminMiddleware,
  createRequireLicenciadoMiddleware,
} from "../presentation/http/middlewares/AuthMiddleware.js";
import { config } from "./config.js";

/**
 * Composition Root / Contenedor de Inyección de Dependencias (DIP).
 * Único lugar donde se instancian implementaciones concretas y se ensamblan las capas.
 */
export function createContainer(overrides = {}) {
  const userRepository =
    overrides.userRepository || new JsonUserRepository(config.usersDataFile);
  const representativeRepository =
    overrides.representativeRepository ||
    new JsonRepresentativeRepository(config.representativesDataFile);
  const patientRepository =
    overrides.patientRepository ||
    new JsonPatientRepository(config.patientsDataFile);
  const vaccineRepository =
    overrides.vaccineRepository ||
    new JsonVaccineRepository(config.vaccinesDataFile);
  const vaccinationRepository =
    overrides.vaccinationRepository ||
    new JsonVaccinationRepository(config.vaccinationsDataFile);
  const auditLogRepository =
    overrides.auditLogRepository ||
    new JsonAuditLogRepository(config.auditLogsDataFile);

  const pdfService =
    overrides.pdfService || new VaccinationCardPdfGenerator(config.clinicInfo);
  const backupExporter =
    overrides.backupExporter || new RelationalBackupExporter();
  const auditLogger = new AuditLogger(auditLogRepository);

  const passwordHasher = overrides.passwordHasher || new ScryptPasswordHasher();
  const tokenService =
    overrides.tokenService || new HmacTokenService(config.tokenSecret);

  const loginUserUseCase = new LoginUserUseCase({
    userReader: userRepository,
    passwordHasher,
    tokenService,
    auditLogger,
  });

  const registerUserUseCase = new RegisterUserUseCase({
    userRepository,
    passwordHasher,
    auditLogger,
  });

  const getCurrentUserUseCase = new GetCurrentUserUseCase({
    userReader: userRepository,
  });

  const recoverPasswordUseCase = new RecoverPasswordUseCase({
    userReader: userRepository,
  });

  const representativeUseCases = new RepresentativeUseCases({
    representativeRepository,
    patientRepository,
    auditLogger,
  });

  const patientUseCases = new PatientUseCases({
    patientRepository,
    representativeRepository,
    vaccinationRepository,
    auditLogger,
  });

  const vaccinationUseCases = new VaccinationUseCases({
    vaccinationRepository,
    patientRepository,
    representativeRepository,
    vaccineRepository,
    userReader: userRepository,
    pdfService,
    clinicInfo: config.clinicInfo,
    auditLogger,
  });

  const adminUserUseCases = new AdminUserUseCases({
    userRepository,
    passwordHasher,
    auditLogger,
  });

  const adminVaccineUseCases = new AdminVaccineUseCases({
    vaccineRepository,
    auditLogger,
  });

  const adminVaccinationCorrectionUseCase = new AdminVaccinationCorrectionUseCase({
    vaccinationRepository,
    patientRepository,
    auditLogger,
  });

  const adminReportsAndAuditUseCases = new AdminReportsAndAuditUseCases({
    userRepository,
    representativeRepository,
    patientRepository,
    vaccineRepository,
    vaccinationRepository,
    auditLogRepository,
    backupExporter,
    auditLogger,
  });

  const authController = new AuthController({
    loginUserUseCase,
    registerUserUseCase,
    getCurrentUserUseCase,
    recoverPasswordUseCase,
  });

  const licenciadoController = new LicenciadoController({
    representativeUseCases,
    patientUseCases,
    vaccinationUseCases,
  });

  const adminController = new AdminController({
    adminUserUseCases,
    adminVaccineUseCases,
    adminVaccinationCorrectionUseCase,
    adminReportsAndAuditUseCases,
  });

  const authMiddleware = createAuthMiddleware(tokenService, userRepository);
  const requireLicenciadoMiddleware = createRequireLicenciadoMiddleware();
  const requireAdminMiddleware = createRequireAdminMiddleware();

  async function ensureAdminUser() {
    const existingAdmin = await userRepository.findByEmail(config.adminAccount.email);
    if (existingAdmin) return existingAdmin;

    const adminPasswordHash = await passwordHasher.hash(config.adminAccount.password);
    const adminUser = new User({
      id: crypto.randomUUID(),
      firstName: config.adminAccount.firstName,
      lastName: config.adminAccount.lastName,
      email: config.adminAccount.email,
      role: USER_ROLES.ADMIN,
      gender: USER_GENDERS.MASCULINO,
      active: true,
      passwordHash: adminPasswordHash,
    });

    return userRepository.save(adminUser);
  }

  async function ensureDefaultVaccines() {
    const total = await vaccineRepository.count();
    if (total > 0) return;

    for (const item of DEFAULT_VACCINE_SCHEME) {
      const vaccine = new Vaccine({
        id: crypto.randomUUID(),
        name: item.name,
        description: item.description,
        recommendedDoses: item.recommendedDoses,
        recommendedAge: item.recommendedAge,
        active: true,
      });
      await vaccineRepository.save(vaccine);
    }
  }

  async function seedDemoUserIfEmpty() {
    const initialTotal = await userRepository.count();
    await ensureAdminUser();
    await ensureDefaultVaccines();

    if (initialTotal > 0) return;

    const demoPasswordHash = await passwordHasher.hash("Vacuni2026");
    const demoUser = new User({
      id: crypto.randomUUID(),
      firstName: "Gregory",
      lastName: "House",
      email: "demo@vacunikids.com",
      role: USER_ROLES.LICENCIADO,
      gender: USER_GENDERS.MASCULINO,
      active: true,
      passwordHash: demoPasswordHash,
    });

    await userRepository.save(demoUser);
  }

  return {
    userRepository,
    representativeRepository,
    patientRepository,
    vaccineRepository,
    vaccinationRepository,
    auditLogRepository,
    pdfService,
    backupExporter,
    auditLogger,
    passwordHasher,
    tokenService,
    loginUserUseCase,
    registerUserUseCase,
    getCurrentUserUseCase,
    recoverPasswordUseCase,
    representativeUseCases,
    patientUseCases,
    vaccinationUseCases,
    adminUserUseCases,
    adminVaccineUseCases,
    adminVaccinationCorrectionUseCase,
    adminReportsAndAuditUseCases,
    authController,
    licenciadoController,
    adminController,
    authMiddleware,
    requireLicenciadoMiddleware,
    requireAdminMiddleware,
    ensureAdminUser,
    ensureDefaultVaccines,
    seedDemoUserIfEmpty,
  };
}
