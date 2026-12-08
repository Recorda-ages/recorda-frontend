import { updateAccountSession } from "@/features/auth/session";
import { authApiClient } from "@/services/api";

import type { Account, AccountChanges } from "../types";

const ACCOUNT_PATH = "/users/me/account";

type AccountRead = Account & { user_id: string };

type AccountUpdateResponse = {
  access_token: string;
  account: AccountRead;
  token_type: string;
};

function toAccount({ email, name, username }: AccountRead): Account {
  return { email, name, username };
}

/** `GET /users/me/account`: name, username and email of the signed-in user. */
export async function getOwnAccount(signal?: AbortSignal): Promise<Account> {
  return toAccount(await authApiClient.get<AccountRead>(ACCOUNT_PATH, { signal }));
}

/**
 * `PATCH /users/me/account`: saves only the fields sent. A taken username or email answers
 * 409 with `details.fields`. The response carries a new token (changing the username
 * invalidates the old one), stored right away so the session goes on.
 */
export async function updateOwnAccount(changes: AccountChanges): Promise<Account> {
  const response = await authApiClient.patch<AccountUpdateResponse>(ACCOUNT_PATH, changes);
  const account = toAccount(response.account);
  await updateAccountSession(response.access_token, {
    name: account.name,
    username: account.username
  });
  return account;
}

/** `DELETE /users/me`. */
export async function deleteOwnAccount() {
  await authApiClient.delete<null>("/users/me");
}
