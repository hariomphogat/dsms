const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("Deploying DSMSRegistry to network:", hre.network.name);
  const registry = await hre.ethers.deployContract("DSMSRegistry");
  await registry.waitForDeployment();
  const address = await registry.getAddress();
  console.log("DSMSRegistry deployed to:", address);

  const out = {
    network: hre.network.name,
    address: address,
    deployedAt: new Date().toISOString(),
  };
  fs.writeFileSync(
    path.join(__dirname, "..", "deployment.json"),
    JSON.stringify(out, null, 2)
  );
  console.log("Deployment info written to contracts/deployment.json");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
