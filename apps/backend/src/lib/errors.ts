export class InternalServerError extends Error {
  constructor() {
    super("internal server error");
  }
}

export class FileTooLargeError extends Error {
  constructor(message = "File size exceeds the maximum allowed limit of 1GB") {
    super(message);
    this.name = "FileTooLargeError";
  }
}

export class UploadSessionNotFoundError extends Error {
  constructor(message = "Upload session not found") {
    super(message);
    this.name = "UploadSessionNotFoundError";
  }
}

export class DownloadIncompleteError extends Error {
  readonly loaded: number;
  readonly expected: number;
  constructor(loaded: number, expected: number) {
    super(`Download incomplete: received ${loaded} of ${expected} bytes`);
    this.name = "DownloadIncompleteError";
    this.loaded = loaded;
    this.expected = expected;
  }
}

const DOMAIN_ERROR_STATUS: Record<string, number> = {
  GenreAlreadyExistsError: 409,
  EmailAlreadyRegisteredError: 409,
  StorageProviderInUseError: 409,
  SeasonNotEmptyError: 409,
  ConflictError: 409,
  UnauthorizedError: 401,
  InvalidCredentialsError: 401,
  ForbiddenError: 403,
  AccountLockedError: 429,
  FileTooLargeError: 413,
  S3NotConfiguredError: 503,
  MinioDockerUnavailableError: 503,
  MinioHealthTimeoutError: 504,
  MinioCredentialsRejectedError: 502,
  InvalidRegistrationInputError: 400,
  InvalidUserInputError: 400,
  CannotDemoteSelfError: 400,
  CannotDeleteSelfError: 400,
  LastAdminError: 400,
  SeriesHighlightWithoutOngoingError: 400,
  SeasonNotOngoingError: 400,
  SeasonMissingScraperUrlError: 400,
  EpisodeParseError: 400,
  EpisodeFetchError: 400,
  MirrorResolveError: 400,
  SeriesParseError: 400,
  SeriesFetchError: 400,
  EpisodeMissingFieldsError: 400,
};

export function getDomainErrorStatus(error: unknown): number | null {
  if (!(error instanceof Error)) return null;
  const name = error.name || error.constructor?.name || "";

  if (name.endsWith("NotFoundError")) return 404;
  if (name.endsWith("AlreadyExistsError")) return 409;

  if (name === "TmdbFetchError") {
    const status = (error as { status?: number }).status;
    return status === 404 ? 404 : 400;
  }

  return DOMAIN_ERROR_STATUS[name] ?? null;
}
