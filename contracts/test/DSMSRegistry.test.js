const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("DSMSRegistry", function () {
  let registry, admin, other;
  const hash1 = ethers.keccak256(ethers.toUtf8Bytes("degree-1"));
  const hash2 = ethers.keccak256(ethers.toUtf8Bytes("degree-2"));

  beforeEach(async function () {
    [admin, other] = await ethers.getSigners();
    registry = await ethers.deployContract("DSMSRegistry");
    await registry.waitForDeployment();
  });

  it("sets the deployer as universityAdmin", async function () {
    expect(await registry.universityAdmin()).to.equal(admin.address);
  });

  it("issues a credential and verifies it", async function () {
    await registry.issueCredential(hash1, "STU-001");
    const [isValid, timestamp, studentId, issuer] = await registry.verifyCredential(hash1);
    expect(isValid).to.equal(true);
    expect(studentId).to.equal("STU-001");
    expect(issuer).to.equal(admin.address);
    expect(timestamp).to.be.greaterThan(0);
    expect(await registry.totalCredentials()).to.equal(1n);
  });

  it("reverts on duplicate hash", async function () {
    await registry.issueCredential(hash1, "STU-001");
    await expect(registry.issueCredential(hash1, "STU-001")).to.be.revertedWith("Credential already exists");
  });

  it("reverts when a non-admin issues", async function () {
    await expect(registry.connect(other).issueCredential(hash1, "STU-001"))
      .to.be.revertedWith("Unauthorized: Only University Admin");
  });

  it("emits CredentialIssued on issuance", async function () {
    await expect(registry.issueCredential(hash1, "STU-001")).to.emit(registry, "CredentialIssued");
  });

  it("batch issues credentials and skips duplicates", async function () {
    await registry.issueCredential(hash1, "STU-001");
    await registry.batchIssueCredentials([hash1, hash2], ["STU-001", "STU-002"]);
    expect(await registry.totalCredentials()).to.equal(2n);
    const [v2] = await registry.verifyCredential(hash2);
    expect(v2).to.equal(true);
  });

  it("reverts batch on array length mismatch", async function () {
    await expect(registry.batchIssueCredentials([hash1, hash2], ["STU-001"]))
      .to.be.revertedWith("Array lengths must match");
  });

  it("returns not-found for an unknown hash", async function () {
    const [isValid] = await registry.verifyCredential(hash2);
    expect(isValid).to.equal(false);
  });
});
