/**
 * Contratos de repositorio de usuarios (ISP + DIP + LSP).
 * Segregados en lectura y escritura para que cada caso de uso dependa
 * solo de las operaciones que realmente necesita.
 */

export class UserReader {
  async findAll() {
    throw new Error("Método 'findAll' debe ser implementado.");
  }

  async findByEmail(_email) {
    throw new Error("Método 'findByEmail' debe ser implementado.");
  }

  async findById(_id) {
    throw new Error("Método 'findById' debe ser implementado.");
  }

  async count() {
    throw new Error("Método 'count' debe ser implementado.");
  }
}

export class UserWriter {
  async save(_user) {
    throw new Error("Método 'save' debe ser implementado.");
  }
}

export class UserRepository extends UserReader {
  async save(_user) {
    throw new Error("Método 'save' debe ser implementado.");
  }
}
