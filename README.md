# NFT Collection – ERC-721 Smart Contract

This project implements an ERC-721–compatible NFT contract with:

- Max supply (`maxSupply`) and total supply tracking (`totalSupply`)
- Valid token IDs: `1..maxSupply`
- Admin-only minting (`safeMint`) using `Ownable`
- Pause/unpause minting (`pauseMinting`, `unpauseMinting`)
- Safe transfers, approvals, and operator approvals (via OpenZeppelin ERC721)
- Base URI–based metadata (`tokenURI = baseURI + tokenId`)
- Burning (`burn`) that updates balances and `totalSupply`
- Comprehensive automated tests (minting, transfers, approvals, failures, gas)

## Tech Stack

- Solidity 0.8.20
- Hardhat + hardhat-toolbox
- OpenZeppelin Contracts v5
- Node.js (via Docker `node:20-alpine`)

## Running Locally

```bash
npm install
npx hardhat compile
npx hardhat test
