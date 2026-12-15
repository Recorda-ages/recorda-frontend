import type { AccountService } from "../types";
import { deleteOwnAccount, getOwnAccount, updateOwnAccount } from "./accountApi";

export const accountAdapter: AccountService = {
  deleteAccount: deleteOwnAccount,
  getAccount: getOwnAccount,
  updateAccount: updateOwnAccount
};
