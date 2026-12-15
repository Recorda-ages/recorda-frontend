import {
  deleteOwnAccount,
  getOwnAccount,
  updateOwnAccount
} from "@/features/account/services/accountApi";
import { accountAdapter } from "@/features/account/services/accountAdapter";
import { AUTH_ME_QUERY_KEY, type CurrentUser } from "@/features/auth/api/getCurrentUser";
import { queryClient } from "@/app/providers/queryClient";
import { ApiError, AUTH_TOKEN_KEY, authApiClient } from "@/services/api";
import { secureStorage } from "@/services/storage";

const serverAccount = {
  email: "john@gmail.com",
  name: "John Doe",
  user_id: "user-1",
  username: "john_doe"
};

const currentUser: CurrentUser = {
  name: "John Doe",
  onboarding_completed: true,
  role: "USER",
  user_id: "user-1",
  username: "john_doe"
};

describe("account services", () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    queryClient.clear();
  });

  it("uses the real API for every operation", () => {
    expect(accountAdapter).toEqual({
      deleteAccount: deleteOwnAccount,
      getAccount: getOwnAccount,
      updateAccount: updateOwnAccount
    });
  });

  it("deletes the signed-in account", async () => {
    const remove = jest.spyOn(authApiClient, "delete").mockResolvedValue(null);

    await deleteOwnAccount();

    expect(remove).toHaveBeenCalledWith("/users/me");
  });

  it("loads the account from GET /users/me/account", async () => {
    const get = jest.spyOn(authApiClient, "get").mockResolvedValue(serverAccount);
    const signal = new AbortController().signal;

    await expect(getOwnAccount(signal)).resolves.toEqual({
      email: "john@gmail.com",
      name: "John Doe",
      username: "john_doe"
    });
    expect(get).toHaveBeenCalledWith("/users/me/account", { signal });
  });

  it("saves the changes with PATCH and keeps the session with the new token", async () => {
    queryClient.setQueryData(AUTH_ME_QUERY_KEY, currentUser);
    const store = jest.spyOn(secureStorage, "setItem").mockResolvedValue(undefined);
    const patch = jest.spyOn(authApiClient, "patch").mockResolvedValue({
      access_token: "jwt-renewed",
      account: { ...serverAccount, name: "John Silva", username: "john_silva" },
      token_type: "bearer"
    });

    await expect(updateOwnAccount({ name: "John Silva", username: "john_silva" })).resolves.toEqual(
      { email: "john@gmail.com", name: "John Silva", username: "john_silva" }
    );
    expect(patch).toHaveBeenCalledWith("/users/me/account", {
      name: "John Silva",
      username: "john_silva"
    });
    expect(store).toHaveBeenCalledWith(AUTH_TOKEN_KEY, "jwt-renewed");
    expect(queryClient.getQueryData(AUTH_ME_QUERY_KEY)).toEqual({
      ...currentUser,
      name: "John Silva",
      username: "john_silva"
    });
  });

  it("passes a conflict on and keeps the current token", async () => {
    const store = jest.spyOn(secureStorage, "setItem").mockResolvedValue(undefined);
    const conflict = new ApiError("CONFLICT", "Usuário já existe", 409, {
      fields: [{ field: "username", message: "Username já está em uso." }]
    });
    jest.spyOn(authApiClient, "patch").mockRejectedValue(conflict);

    await expect(updateOwnAccount({ username: "admin" })).rejects.toBe(conflict);
    expect(store).not.toHaveBeenCalled();
  });
});
