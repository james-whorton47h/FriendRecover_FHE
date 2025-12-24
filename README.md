# Confidential Wallet Recovery with Hidden Friends

Confidential Wallet Recovery with Hidden Friends harnesses the power of **Zama's Fully Homomorphic Encryption technology** to innovate secure wallet recovery strategies. This project enables users to recover their wallets through a social recovery mechanism while keeping their guardian list hidden on-chain, effectively mitigating the risk of social attacks.

## The Problem Statement

In the rapidly evolving landscape of Web3 and digital assets, losing access to wallets can be a distressing experience. Traditional wallet recovery methods often expose users’ social circles and make them vulnerable to targeted attacks. The challenge lies in balancing the need for secure recovery mechanisms without compromising privacy or the integrity of user’s relationships.

## How FHE Provides a Solution

Fully Homomorphic Encryption (FHE) stands at the forefront of cryptographic innovations, allowing computations on encrypted data without requiring decryption. This project leverages Zama's open-source libraries, such as **Concrete** and the **zama-fhe SDK**, enabling a unique implementation where users can securely manage guardians while hiding their identities. The result is a privacy-preserving recovery process where only the necessary data is exposed, reducing the risk of exploitation that accompanies traditional recovery methods.

## Key Features

- **Encrypted Guardian Setup:** Establish a secure list of guardians who can assist in wallet recovery while ensuring their identities remain confidential.
- **FHE Signature Weight Aggregation:** Leverage advanced cryptographic techniques to aggregate signatures from multiple guardians without revealing their identities.
- **Privacy-Preserving Recovery Process:** Users can recover their wallets through a streamlined step-by-step process that ensures privacy and security.
- **Key Shard Management:** Distribute key shards among multiple guardians to enhance security, ensuring that no single point of failure exists.

## Technology Stack

- **Programming Languages:** Solidity, JavaScript
- **Frameworks:** Hardhat for deployment, testing, and management
- **Key Dependencies:**
  - Zama FHE SDK (for confidential computations)
  - Web3.js (for interacting with the Ethereum blockchain)
- **Databases:** IPFS for decentralized storage of some user-related data

## Directory Structure
FriendRecover_FHE/
├── contracts/
│   └── FriendRecover.sol
├── scripts/
│   └── deploy.js
├── test/
│   └── FriendRecover.test.js
├── package.json
└── README.md

## Installation Guide

To get started with the Confidential Wallet Recovery with Hidden Friends project, follow these steps:

1. **Ensure you have Node.js installed** on your machine. You can download it from the official Node.js website.
2. **Install Hardhat** by running the following command:bash
   npm install --save-dev hardhat
3. **Clone the repository** to your local machine using a method other than `git clone`. Simply download the files and extract them into a directory.
4. **Navigate to the project directory** and install the required dependencies:bash
   npm install
   This will also fetch the necessary Zama FHE libraries.

## Build & Run Guide

Once the setup is complete, you can compile, test, and run the application using the following commands:

1. **Compile the contracts**:bash
   npx hardhat compile

2. **Run tests** to ensure everything is functioning as expected:bash
   npx hardhat test

3. **Deploy the contracts** to a local or test blockchain:bash
   npx hardhat run scripts/deploy.js --network localhost

## Example Usage

Here’s a quick example of how you can utilize the recovery process within the application:javascript
const FriendRecover = artifacts.require("FriendRecover");

async function recoverWallet(guardianSignatures) {
    const instance = await FriendRecover.deployed();
    const recoveryStatus = await instance.recoverWallet(guardianSignatures);
    console.log("Wallet recovery status:", recoveryStatus);
}

// Example guardian signatures
const guardianSignatures = [
    "signature1",
    "signature2",
    "signature3",
];

recoverWallet(guardianSignatures);

This function demonstrates how to invoke the wallet recovery mechanism by utilizing signatures from the guardians.

## Acknowledgements

### Powered by Zama

We would like to extend our heartfelt gratitude to the Zama team for their pioneering work and open-source tools that enable the development of secure and confidential blockchain applications. Through their innovative solutions, projects like Confidential Wallet Recovery with Hidden Friends become a reality, empowering users to maintain control over their digital assets securely.