// scripts/deploy-dao.ts

// Deploy DAO contracts to blockchain

import { ethers } from ‘hardhat’;

import { Contract, ContractFactory } from ‘ethers’;

import fs from ‘fs’;

import path from ‘path’;

async function main() {

  console.log(’🚀 Deploying QuantumMesh DAO...’);

  // Get signers

  const [deployer] = await ethers.getSigners();

  console.log(’Deploying contracts with account:’, deployer.address);

  console.log(’Account balance:’, ethers.formatEther(await ethers.provider.getBalance(deployer.address)));

  // Deploy addresses

  const treasury = process.env.TREASURY_ADDRESS || deployer.address;

  const team = process.env.TEAM_ADDRESS || deployer.address;

  const nodeRewards = process.env.NODE_REWARDS_ADDRESS || deployer.address;

  const community = process.env.COMMUNITY_ADDRESS || deployer.address;

  // Deploy Governance Token

  console.log(’\n📜 Deploying QuantumMesh Token...’);

  const Token: ContractFactory = await ethers.getContractFactory(’QuantumMeshToken’);

  const token: Contract = await Token.deploy(

    treasury,

    team,

    nodeRewards,

    community

  );

  await token.waitForDeployment();

  const tokenAddress = await token.getAddress();

  console.log(’✅ Token deployed to:’, tokenAddress);

  // Deploy DAO Contract

  console.log(’\n📜 Deploying QuantumMesh DAO...’);

  const DAO: ContractFactory = await ethers.getContractFactory(’QuantumMeshDAO’);

  const dao: Contract = await DAO.deploy(tokenAddress, treasury);

  await dao.waitForDeployment();

  const daoAddress = await dao.getAddress();

  console.log(’✅ DAO deployed to:’, daoAddress);

  // Grant roles

  console.log(’\n🔐 Setting up roles...’);

  const PROPOSER_ROLE = await dao.PROPOSER_ROLE();

  const EXECUTOR_ROLE = await dao.EXECUTOR_ROLE();

  // Grant proposer role to community

  await dao.grantRole(PROPOSER_ROLE, community);

  console.log(’✅ Granted PROPOSER_ROLE to community’);

  // Grant executor role to DAO itself (for self-execution)

  await dao.grantRole(EXECUTOR_ROLE, daoAddress);

  console.log(’✅ Granted EXECUTOR_ROLE to DAO’);

  // Transfer initial tokens to DAO treasury

  console.log(’\n💰 Funding DAO treasury...’);

  const fundAmount = ethers.parseEther(’1000000’); // 1M tokens

  await token.transfer(daoAddress, fundAmount);

  console.log(`✅ Transferred ${ethers.formatEther(fundAmount)} QM to DAO treasury`);

  // Save deployment info

  const deploymentInfo = {

    network: (await ethers.provider.getNetwork()).name,

    chainId: (await ethers.provider.getNetwork()).chainId.toString(),

    contracts: {

      token: {

        address: tokenAddress,

        blockNumber: (await token.deploymentTransaction()?.wait())?.blockNumber,

      },

      dao: {

        address: daoAddress,

        blockNumber: (await dao.deploymentTransaction()?.wait())?.blockNumber,

      },

    },

    deployer: deployer.address,

    timestamp: new Date().toISOString(),

  };

  const deploymentPath = path.join(__dirname, ‘../deployments’);

  if (!fs.existsSync(deploymentPath)) {

    fs.mkdirSync(deploymentPath, { recursive: true });

  }

  fs.writeFileSync(

    path.join(deploymentPath, `dao-${deploymentInfo.chainId}.json`),

    JSON.stringify(deploymentInfo, null, 2)

  );

  console.log(’\n📁 Deployment info saved to:’, path.join(deploymentPath, `dao-${deploymentInfo.chainId}.json`));

  // Verify contracts

  if (process.env.ETHERSCAN_API_KEY) {

    console.log(’\n🔍 Verifying contracts on Etherscan...’);

    await hre.run(’verify:verify’, {

      address: tokenAddress,

      constructorArguments: [treasury, team, nodeRewards, community],

    });

    console.log(’✅ Token contract verified’);

    await hre.run(’verify:verify’, {

      address: daoAddress,

      constructorArguments: [tokenAddress, treasury],

    });

    console.log(’✅ DAO contract verified’);

  }

  console.log(’\n🎉 DAO deployment complete!’);

  console.log(’Token:’, tokenAddress);

  console.log(’DAO:’, daoAddress);

}

main()

  .then(() => process.exit(0))

  .catch((error) => {

    console.error(error);

    process.exit(1);

  });