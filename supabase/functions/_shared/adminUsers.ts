export interface AuthUserPageGateway {
  listUsers(
    page: number,
    perPage: number,
  ): Promise<readonly { id: string; email?: string }[]>;
}

export class AdminUserResolutionError extends Error {
  constructor() {
    super('Member email resolution failed');
    this.name = 'AdminUserResolutionError';
  }
}

export async function resolveAuthEmails(
  gateway: AuthUserPageGateway,
  userIds: readonly string[],
  options: { perPage: number; maxPages: number } = {
    perPage: 1000,
    maxPages: 100,
  },
): Promise<Map<string, string>> {
  const requested = new Set(userIds);
  const resolved = new Map<string, string>();

  for (let page = 1; page <= options.maxPages; page += 1) {
    let users: readonly { id: string; email?: string }[];
    try {
      users = await gateway.listUsers(page, options.perPage);
    } catch {
      throw new AdminUserResolutionError();
    }

    for (const user of users) {
      if (requested.has(user.id) && user.email) {
        resolved.set(user.id, user.email);
      }
    }

    if (resolved.size === requested.size) {
      return resolved;
    }
    if (users.length < options.perPage) {
      break;
    }
  }

  throw new AdminUserResolutionError();
}

export async function findAuthUserByEmail(
  gateway: AuthUserPageGateway,
  email: string,
  options: { perPage: number; maxPages: number } = {
    perPage: 1000,
    maxPages: 100,
  },
): Promise<{ userId: string } | null> {
  const normalizedEmail = email.trim().toLowerCase();

  for (let page = 1; page <= options.maxPages; page += 1) {
    let users: readonly { id: string; email?: string }[];
    try {
      users = await gateway.listUsers(page, options.perPage);
    } catch {
      throw new AdminUserResolutionError();
    }

    const matched = users.find(
      (user) => user.email?.trim().toLowerCase() === normalizedEmail,
    );
    if (matched) {
      return { userId: matched.id };
    }
    if (users.length < options.perPage) {
      return null;
    }
  }

  return null;
}
