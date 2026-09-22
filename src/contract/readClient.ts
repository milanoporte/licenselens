import { createClient } from "genlayer-js";
import { TransactionHashVariant } from "genlayer-js/types";
import { TransactionStatus } from "genlayer-js/types";
import type { TransactionClient } from "../transaction/receipt";
import { CONFIG } from "../config";
import { GET_CHECK_METHOD } from "./abi";

export interface ContractReader {
  readContract(args: {
    address: `0x${string}`;
    functionName: string;
    args: string[];
    transactionHashVariant: TransactionHashVariant;
  }): Promise<unknown>;
}

export const readClient: ContractReader = createClient({ chain: CONFIG.chain, endpoint: CONFIG.rpcUrl });
const sdkClient = createClient({ chain: CONFIG.chain, endpoint: CONFIG.rpcUrl });
export const transactionClient: TransactionClient = {
  getTransaction: ({ hash }) => sdkClient.getTransaction({ hash }),
  waitForTransactionReceipt: ({ hash }) => sdkClient.waitForTransactionReceipt({ hash, status: TransactionStatus.FINALIZED }),
};

export function readRawCheck(checkId: string, client: ContractReader = readClient): Promise<unknown> {
  return client.readContract({
    address: CONFIG.contractAddress,
    functionName: GET_CHECK_METHOD,
    args: [checkId],
    transactionHashVariant: TransactionHashVariant.LATEST_FINAL,
  });
}
