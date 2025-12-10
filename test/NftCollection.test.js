const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("NftCollection", function () {
  const NAME = "MyNFT";
  const SYMBOL = "MNFT";
  const MAX_SUPPLY = 5;
  const BASE_URI = "https://example.com/metadata/";

  async function deployFixture() {
    const [owner, user1, user2, operator] = await ethers.getSigners();
    const NftCollection = await ethers.getContractFactory("NftCollection");
    const nft = await NftCollection.deploy(NAME, SYMBOL, MAX_SUPPLY, BASE_URI);
    await nft.waitForDeployment();

    return { nft, owner, user1, user2, operator };
  }

  // --------------------------------------------------------------------------
  // Deployment / configuration
  // --------------------------------------------------------------------------

  it("initial configuration is correct", async () => {
    const { nft, owner } = await deployFixture();
    expect(await nft.name()).to.equal(NAME);
    expect(await nft.symbol()).to.equal(SYMBOL);
    expect(await nft.maxSupply()).to.equal(MAX_SUPPLY);
    expect(await nft.totalSupply()).to.equal(0);
    expect(await nft.mintingPaused()).to.equal(false);
    expect(await nft.owner()).to.equal(owner.address);
    expect(await nft.getBaseURI()).to.equal(BASE_URI);
  });

  // --------------------------------------------------------------------------
  // Minting
  // --------------------------------------------------------------------------

  it("only owner can mint", async () => {
    const { nft, user1 } = await deployFixture();
    await expect(
        nft.connect(user1).safeMint(user1.address, 1)
    ).to.be.reverted;
  });

  it("mints token, updates balance and totalSupply, emits Transfer", async () => {
    const { nft, owner, user1 } = await deployFixture();

    const tx = await nft.connect(owner).safeMint(user1.address, 1);
    await expect(tx)
      .to.emit(nft, "Transfer")
      .withArgs(ethers.ZeroAddress, user1.address, 1);

    expect(await nft.totalSupply()).to.equal(1);
    expect(await nft.balanceOf(user1.address)).to.equal(1);
    expect(await nft.ownerOf(1)).to.equal(user1.address);
  });

  it("reverts when minting to zero address", async () => {
    const { nft, owner } = await deployFixture();
    await expect(
      nft.connect(owner).safeMint(ethers.ZeroAddress, 1)
    ).to.be.revertedWith("Invalid to address");
  });

  it("reverts when minting invalid tokenId (0 or > max)", async () => {
    const { nft, owner } = await deployFixture();

    await expect(
      nft.connect(owner).safeMint(owner.address, 0)
    ).to.be.revertedWith("Invalid tokenId");

    await expect(
      nft.connect(owner).safeMint(owner.address, MAX_SUPPLY + 1)
    ).to.be.revertedWith("Invalid tokenId");
  });

  it("reverts when minting beyond max supply", async () => {
    const { nft, owner, user1 } = await deployFixture();

    for (let i = 1; i <= MAX_SUPPLY; i++) {
      await nft.connect(owner).safeMint(user1.address, i);
    }

    await expect(
      nft.connect(owner).safeMint(user1.address, MAX_SUPPLY) // any id, supply already max
    ).to.be.revertedWith("Max supply reached");
  });

  it("can pause and unpause minting", async () => {
    const { nft, owner, user1 } = await deployFixture();

    await nft.connect(owner).pauseMinting();
    expect(await nft.mintingPaused()).to.equal(true);

    await expect(
      nft.connect(owner).safeMint(user1.address, 1)
    ).to.be.revertedWith("Minting is paused");

    await nft.connect(owner).unpauseMinting();
    expect(await nft.mintingPaused()).to.equal(false);

    await nft.connect(owner).safeMint(user1.address, 1);
    expect(await nft.totalSupply()).to.equal(1);
  });

  // --------------------------------------------------------------------------
  // Transfers
  // --------------------------------------------------------------------------

  it("owner can transfer their token", async () => {
    const { nft, owner, user1, user2 } = await deployFixture();
    await nft.connect(owner).safeMint(user1.address, 1);

    const tx = await nft
      .connect(user1)
      .transferFrom(user1.address, user2.address, 1);

    await expect(tx)
      .to.emit(nft, "Transfer")
      .withArgs(user1.address, user2.address, 1);

    expect(await nft.ownerOf(1)).to.equal(user2.address);
    expect(await nft.balanceOf(user1.address)).to.equal(0);
    expect(await nft.balanceOf(user2.address)).to.equal(1);
  });

  it("reverts transfer for non-owner non-approved caller", async () => {
    const { nft, owner, user1, user2 } = await deployFixture();
    await nft.connect(owner).safeMint(user1.address, 1);

    await expect(
        nft.connect(user2).transferFrom(user1.address, user2.address, 1)
    ).to.be.reverted;

  });

  it("reverts when transferring non-existent token", async () => {
    const { nft, user1, user2 } = await deployFixture();

    await expect(
        nft.connect(user1).transferFrom(user1.address, user2.address, 999)
    ).to.be.reverted;
  });

  it("reverts when transferring to zero address", async () => {
    const { nft, owner, user1 } = await deployFixture();
    await nft.connect(owner).safeMint(user1.address, 1);

    await expect(
        nft.connect(user1).transferFrom(user1.address, ethers.ZeroAddress, 1)
    ).to.be.reverted;
  });

  // --------------------------------------------------------------------------
  // Approvals & operator approvals
  // --------------------------------------------------------------------------

  it("approve allows another address to transfer the token", async () => {
    const { nft, owner, user1, user2 } = await deployFixture();
    await nft.connect(owner).safeMint(user1.address, 1);

    const approveTx = await nft.connect(user1).approve(user2.address, 1);
    await expect(approveTx)
      .to.emit(nft, "Approval")
      .withArgs(user1.address, user2.address, 1);

    expect(await nft.getApproved(1)).to.equal(user2.address);

    const transferTx = await nft
      .connect(user2)
      .transferFrom(user1.address, user2.address, 1);

    await expect(transferTx)
      .to.emit(nft, "Transfer")
      .withArgs(user1.address, user2.address, 1);
  });

  it("operator approval allows operator to move multiple tokens", async () => {
    const { nft, owner, user1, operator } = await deployFixture();
    await nft.connect(owner).safeMint(user1.address, 1);
    await nft.connect(owner).safeMint(user1.address, 2);

    const tx = await nft
      .connect(user1)
      .setApprovalForAll(operator.address, true);
    await expect(tx)
      .to.emit(nft, "ApprovalForAll")
      .withArgs(user1.address, operator.address, true);

    expect(await nft.isApprovedForAll(user1.address, operator.address)).to.eq(
      true
    );

    await nft
      .connect(operator)
      .transferFrom(user1.address, owner.address, 1);
    await nft
      .connect(operator)
      .transferFrom(user1.address, owner.address, 2);

    expect(await nft.balanceOf(user1.address)).to.equal(0);
    expect(await nft.balanceOf(owner.address)).to.equal(2);
  });

  it("supports repeated approvals and revoking", async () => {
    const { nft, owner, user1, user2 } = await deployFixture();
    await nft.connect(owner).safeMint(user1.address, 1);

    await nft.connect(user1).approve(user2.address, 1);
    expect(await nft.getApproved(1)).to.equal(user2.address);

    // approve same again
    await nft.connect(user1).approve(user2.address, 1);
    expect(await nft.getApproved(1)).to.equal(user2.address);

    // revoke
    await nft.connect(user1).approve(ethers.ZeroAddress, 1);
    expect(await nft.getApproved(1)).to.equal(ethers.ZeroAddress);
  });

  // --------------------------------------------------------------------------
  // Metadata
  // --------------------------------------------------------------------------

  it("returns correct tokenURI for minted token", async () => {
    const { nft, owner, user1 } = await deployFixture();
    await nft.connect(owner).safeMint(user1.address, 1);

    const uri = await nft.tokenURI(1);
    expect(uri).to.equal(`${BASE_URI}1`);
  });

  it("reverts tokenURI for non-existent token", async () => {
    const { nft } = await deployFixture();
    await expect(nft.tokenURI(1)).to.be.reverted;
  });

  // --------------------------------------------------------------------------
  // Burning
  // --------------------------------------------------------------------------

  it("burn updates balances and totalSupply", async () => {
    const { nft, owner, user1 } = await deployFixture();
    await nft.connect(owner).safeMint(user1.address, 1);

    expect(await nft.totalSupply()).to.equal(1);
    await nft.connect(user1).burn(1);
    expect(await nft.totalSupply()).to.equal(0);
    expect(await nft.balanceOf(user1.address)).to.equal(0);

    await expect(nft.ownerOf(1)).to.be.reverted;
  });

  it("only owner or approved can burn", async () => {
    const { nft, owner, user1, user2 } = await deployFixture();
    await nft.connect(owner).safeMint(user1.address, 1);

    await expect(nft.connect(user2).burn(1)).to.be.revertedWith(
      "Caller is not owner nor approved"
    );
  });

  // --------------------------------------------------------------------------
  // Gas check
  // --------------------------------------------------------------------------

  it("mint + transfer stays within reasonable gas bound", async () => {
    const { nft, owner, user1, user2 } = await deployFixture();

    const mintTx = await nft.connect(owner).safeMint(user1.address, 1);
    const mintReceipt = await mintTx.wait();
    const transferTx = await nft
      .connect(user1)
      .transferFrom(user1.address, user2.address, 1);
    const transferReceipt = await transferTx.wait();

    const totalGas = mintReceipt.gasUsed + transferReceipt.gasUsed;

    // Very generous bound, adjust if you want stricter check
    expect(totalGas).to.be.lte(400000n);
  });
});
