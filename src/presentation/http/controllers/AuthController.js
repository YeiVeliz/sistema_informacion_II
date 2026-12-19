/**
 * Controlador HTTP de Autenticación (SRP + DIP).
 * Traduce peticiones HTTP a casos de uso y formatea respuestas JSON consistentes.
 */
export class AuthController {
  constructor({
    loginUserUseCase,
    registerUserUseCase,
    getCurrentUserUseCase,
    recoverPasswordUseCase,
  }) {
    this.loginUserUseCase = loginUserUseCase;
    this.registerUserUseCase = registerUserUseCase;
    this.getCurrentUserUseCase = getCurrentUserUseCase;
    this.recoverPasswordUseCase = recoverPasswordUseCase;
  }

  login = async (req, res, next) => {
    try {
      const { email, password, remember } = req.body ?? {};
      const result = await this.loginUserUseCase.execute({
        email,
        password,
        remember: Boolean(remember),
      });

      res.status(200).json({
        ok: true,
        message: "Sesión iniciada correctamente.",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  register = async (req, res, next) => {
    try {
      const {
        firstName,
        lastName,
        email,
        role,
        gender,
        password,
        confirmPassword,
        acceptTerms,
      } = req.body ?? {};

      const result = await this.registerUserUseCase.execute({
        firstName,
        lastName,
        email,
        role,
        gender,
        password,
        confirmPassword,
        acceptTerms,
      });

      res.status(201).json({
        ok: true,
        message: "Cuenta creada con éxito.",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  me = async (req, res, next) => {
    try {
      const result = await this.getCurrentUserUseCase.execute(req.auth?.sub);

      res.status(200).json({
        ok: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  recover = async (req, res, next) => {
    try {
      const { email } = req.body ?? {};
      const result = await this.recoverPasswordUseCase.execute({ email });

      res.status(200).json({
        ok: true,
        message: result.message,
        data: { sent: result.sent },
      });
    } catch (error) {
      next(error);
    }
  };

  logout = (_req, res) => {
    res.status(200).json({
      ok: true,
      message: "Sesión cerrada correctamente.",
    });
  };
}
