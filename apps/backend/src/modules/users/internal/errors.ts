export class InvalidUserInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidUserInputError";
  }
}

export class CannotDemoteSelfError extends Error {
  constructor() {
    super("cannot demote your own admin role");
    this.name = "CannotDemoteSelfError";
  }
}

export class CannotDeleteSelfError extends Error {
  constructor() {
    super("cannot delete your own account");
    this.name = "CannotDeleteSelfError";
  }
}

export class LastAdminError extends Error {
  constructor(message = "cannot remove or demote the last remaining admin") {
    super(message);
    this.name = "LastAdminError";
  }
}
