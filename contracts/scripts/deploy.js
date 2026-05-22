const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("Deploying DSMSRegistry to network:", hre.network.name);
  const registry = await hre.ethers.deployContract("DSMSRegistry");
  await registry.waitForDeployment();
  const address = await registry.getAddress();

  const deployTx = registry.deploymentTransaction();
  const receipt = deployTx ? await deployTx.wait() : null;
  const blockNumber = receipt ? receipt.blockNumber : 0;

  console.log("DSMSRegistry deployed to:", address);
  console.log("Deployment block:", blockNumber);

  const out = {
    network: hre.network.name,
    address: address,
    blockNumber: blockNumber,
    deployedAt: new Date().toISOString(),
  };
  fs.writeFileSync(
    path.join(__dirname, "..", "deployment.json"),
    JSON.stringify(out, null, 2)
  );
  console.log("Deployment info written to contracts/deployment.json");

  if (hre.network.name !== "localhost" && hre.network.name !== "hardhat") {
    console.log(
      `\nNext: set CONTRACT_ADDRESS=${address} and ` +
        `CONTRACT_DEPLOY_BLOCK=${blockNumber} in the application .env`
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
