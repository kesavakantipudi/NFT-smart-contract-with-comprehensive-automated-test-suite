// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract NftCollection is ERC721, Ownable {
    /// @notice Maximum number of tokens that can ever be minted
    uint256 public immutable maxSupply;

    /// @notice Total number of tokens currently in existence (minted - burned)
    uint256 public totalSupply;

    /// @notice Base URI used for token metadata
    string private _baseTokenURI;

    /// @notice Flag to control whether minting is allowed
    bool public mintingPaused;

    /// @dev Emitted when minting is paused
    event MintingPaused(address account);

    /// @dev Emitted when minting is unpaused
    event MintingUnpaused(address account);

    /**
     * @param name_        Token collection name
     * @param symbol_      Token collection symbol
     * @param maxSupply_   Maximum number of tokens that can be minted
     * @param baseURI_     Base URI for token metadata
     */
    constructor(
        string memory name_,
        string memory symbol_,
        uint256 maxSupply_,
        string memory baseURI_
    ) ERC721(name_, symbol_) Ownable(msg.sender) {
        require(maxSupply_ > 0, "Max supply must be > 0");
        maxSupply = maxSupply_;
        _baseTokenURI = baseURI_;
        mintingPaused = false;
    }

    // ------------------------------------------------------------------------
    // Minting / Burning
    // ------------------------------------------------------------------------

    /**
     * @notice Safely mints a new token to address `to` with given `tokenId`.
     * @dev Only contract owner (admin) can mint. Enforces:
     *      - minting not paused
     *      - non-zero recipient
     *      - tokenId in [1, maxSupply]
     *      - totalSupply < maxSupply
     */
    function safeMint(address to, uint256 tokenId) external onlyOwner {
        require(!mintingPaused, "Minting is paused");
        require(to != address(0), "Invalid to address");
        require(tokenId > 0 && tokenId <= maxSupply, "Invalid tokenId");
        require(totalSupply < maxSupply, "Max supply reached");

        // _safeMint will revert if token already exists or receiver is invalid
        _safeMint(to, tokenId);
        totalSupply += 1;
    }

    /**
     * @notice Burns a token. Caller must be owner or approved.
     * @param tokenId Token to burn
     */
    function burn(uint256 tokenId) external {
        // Get the current owner (this will revert if token doesn't exist)
        address owner = ownerOf(tokenId);

        // Use OZ v5 internal authorization helper
        require(
            _isAuthorized(owner, msg.sender, tokenId),
            "Caller is not owner nor approved"
        );

        _burn(tokenId);
        totalSupply -= 1;
    }


    // ------------------------------------------------------------------------
    // Minting control (pause / unpause)
    // ------------------------------------------------------------------------

    function pauseMinting() external onlyOwner {
        require(!mintingPaused, "Minting already paused");
        mintingPaused = true;
        emit MintingPaused(_msgSender());
    }

    function unpauseMinting() external onlyOwner {
        require(mintingPaused, "Minting not paused");
        mintingPaused = false;
        emit MintingUnpaused(_msgSender());
    }

    // ------------------------------------------------------------------------
    // Metadata
    // ------------------------------------------------------------------------

    /**
     * @dev Override ERC721 _baseURI hook to use our stored base URI.
     */
    function _baseURI() internal view override returns (string memory) {
        return _baseTokenURI;
    }

    /**
     * @notice Updates the base URI (admin-only).
     */
    function setBaseURI(string calldata newBaseURI) external onlyOwner {
        _baseTokenURI = newBaseURI;
    }

    /**
     * @notice Returns the metadata URI for a token.
     * @dev Reverts if token does not exist (handled by ERC721).
     */
    function tokenURI(uint256 tokenId)
        public
        view
        override
        returns (string memory)
    {
        return super.tokenURI(tokenId);
    }

    // ------------------------------------------------------------------------
    // View helpers / configuration
    // ------------------------------------------------------------------------

    function getBaseURI() external view returns (string memory) {
        return _baseTokenURI;
    }
}
