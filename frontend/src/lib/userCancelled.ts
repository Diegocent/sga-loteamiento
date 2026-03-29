/** Se lanza cuando el usuario cierra el diálogo de confirmación sin aceptar. */
export class UserCancelledAction extends Error {
  constructor(message = "Acción cancelada por el usuario") {
    super(message)
    this.name = "UserCancelledAction"
  }
}

export function isUserCancelledAction(e: unknown): e is UserCancelledAction {
  return e instanceof UserCancelledAction
}
