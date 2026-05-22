import { ethers } from "ethers";
import abiJson from "./abi/DSMSRegistry.json";

// Server-side ethers v6 integration with the DSMSRegistry smart contract.

const abi = abiJson as ethers.InterfaceAbi;

type DSMSContract = ethers.BaseContract & {
  issueCredential(
    documentHash: string,
    studentId: string,
  ): Promise<ethers.ContractTransactionResponse>;
  batchIssueCredentials(
    documentHashes: string[],
    studentIds: string[],
  ): Promise<ethers.ContractTransactionResponse>;
  verifyCredential(
    documentHash: string,
  ): Promise<[boolean, bigint, string, string]>;
  totalCredentials(): Promise<bigint>;
  universityAdmin(): Promise<string>;
};

export type IssuanceEvent = {
  documentHash: string;
  studentId: string;
  issuer: string;
  timestamp: number;
  txHash: string;
  blockNumber: number;
};

function rpcUrl(): string {
  return process.env.RPC_URL || "http://127.0.0.1:8545";
}

function contractAddress(): string {
  const address = process.env.CONTRACT_ADDRESS;
  if (!address) {
    throw new Error(
      "CONTRACT_ADDRESS is not set — deploy the smart contract first.",
    );
  }
  return address;
}

/** Whether the blockchain layer has been configured (contract deployed). */
export function isChainConfigured(): boolean {
  return Boolean(process.env.CONTRACT_ADDRESS);
}

export function getProvider(): ethers.JsonRpcProvider {
  return new ethers.JsonRpcProvider(rpcUrl());
}

function getServerSigner(): ethers.Wallet {
  const key = process.env.ADMIN_PRIVATE_KEY;
  if (!key) throw new Error("ADMIN_PRIVATE_KEY is not set.");
  return new ethers.Wallet(key, getProvider());
}

export function getReadContract(): DSMSContract {
  return new ethers.Contract(
    contractAddress(),
    abi,
    getProvider(),
  ) as unknown as DSMSContract;
}

function getWriteContract(signer: ethers.Wallet): DSMSContract {
  return new ethers.Contract(
    contractAddress(),
    abi,
    signer,
  ) as unknown as DSMSContract;
}

/** Notarizes a single credential hash on-chain (server-signed). */
export async function issueCredentialOnChain(
  documentHash: string,
  studentId: string,
): Promise<{ txHash: string; issuer: string }> {
  const signer = getServerSigner();
  const contract = getWriteContract(signer);
  const tx = await contract.issueCredential(documentHash, studentId);
  await tx.wait();
  return { txHash: tx.hash, issuer: signer.address };
}

/** Notarizes multiple credential hashes in a single transaction. */
export async function batchIssueOnChain(
  documentHashes: string[],
  studentIds: string[],
): Promise<{ txHash: string; issuer: string }> {
  const signer = getServerSigner();
  const contract = getWriteContract(signer);
  const tx = await contract.batchIssueCredentials(documentHashes, studentIds);
  await tx.wait();
  return { txHash: tx.hash, issuer: signer.address };
}

/** Reads a credential record from the chain (no wallet required). */
export async function verifyOnChain(documentHash: string): Promise<{
  isValid: boolean;
  timestamp: number;
  studentId: string;
  issuer: string;
}> {
  const contract = getReadContract();
  const [isValid, timestamp, studentId, issuer] =
    await contract.verifyCredential(documentHash);
  return {
    isValid,
    timestamp: Number(timestamp),
    studentId,
    issuer,
  };
}

/** Total number of credentials notarized on the contract. */
export async function getTotalCredentials(): Promise<number> {
  const contract = getReadContract();
  return Number(await contract.totalCredentials());
}

/** Reads recent CredentialIssued events from the chain, newest first. */
export async function getRecentIssuances(
  limit = 30,
): Promise<IssuanceEvent[]> {
  const contract = getReadContract();
  // Scan from the contract's deployment block. 0 is fine for a local node;
  // set CONTRACT_DEPLOY_BLOCK on public networks so the scan doesn't start
  // from genesis (which RPC providers reject for large ranges).
  const fromBlock = Number(process.env.CONTRACT_DEPLOY_BLOCK) || 0;
  const events = await contract.queryFilter(
    "CredentialIssued",
    fromBlock,
    "latest",
  );
  return events
    .filter((e): e is ethers.EventLog => "args" in e)
    .map((e) => ({
      documentHash: String(e.args[0]),
      studentId: String(e.args[1]),
      issuer: String(e.args[2]),
      timestamp: Number(e.args[3]),
      txHash: e.transactionHash,
      blockNumber: e.blockNumber,
    }))
    .sort((a, b) => b.blockNumber - a.blockNumber)
    .slice(0, limit);
}
