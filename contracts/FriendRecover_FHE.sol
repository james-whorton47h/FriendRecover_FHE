pragma solidity ^0.8.24;

import { FHE, euint32, externalEuint32 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract FriendRecover_FHE is ZamaEthereumConfig {
    
    struct Guardian {
        address guardianAddress;        
        euint32 encryptedWeight;        
        uint256 publicWeight;           
        bool isVerified;               
    }
    
    struct RecoveryRequest {
        address requester;              
        uint256 timestamp;              
        bool isCompleted;               
        uint256 threshold;              
    }
    
    mapping(address => Guardian[]) public guardians;
    mapping(address => RecoveryRequest) public recoveryRequests;
    mapping(address => mapping(address => bool)) public isGuardian;
    
    event GuardianAdded(address indexed wallet, address indexed guardian);
    event RecoveryInitiated(address indexed wallet, address indexed requester);
    event RecoveryCompleted(address indexed wallet);
    
    constructor() ZamaEthereumConfig() {
    }
    
    function addGuardian(
        address wallet,
        address guardianAddress,
        externalEuint32 encryptedWeight,
        bytes calldata inputProof,
        uint256 publicWeight
    ) external {
        require(msg.sender == wallet, "Only wallet owner can add guardians");
        require(!isGuardian[wallet][guardianAddress], "Guardian already exists");
        
        require(FHE.isInitialized(FHE.fromExternal(encryptedWeight, inputProof)), "Invalid encrypted input");
        
        guardians[wallet].push(Guardian({
            guardianAddress: guardianAddress,
            encryptedWeight: FHE.fromExternal(encryptedWeight, inputProof),
            publicWeight: publicWeight,
            isVerified: false
        }));
        
        isGuardian[wallet][guardianAddress] = true;
        
        FHE.allowThis(guardians[wallet][guardians[wallet].length - 1].encryptedWeight);
        FHE.makePubliclyDecryptable(guardians[wallet][guardians[wallet].length - 1].encryptedWeight);
        
        emit GuardianAdded(wallet, guardianAddress);
    }
    
    function initiateRecovery(address wallet, uint256 threshold) external {
        require(!recoveryRequests[wallet].isCompleted, "Recovery already completed");
        
        recoveryRequests[wallet] = RecoveryRequest({
            requester: msg.sender,
            timestamp: block.timestamp,
            isCompleted: false,
            threshold: threshold
        });
        
        emit RecoveryInitiated(wallet, msg.sender);
    }
    
    function verifyGuardianSignature(
        address wallet,
        bytes memory abiEncodedClearValue,
        bytes memory decryptionProof
    ) external {
        require(recoveryRequests[wallet].requester != address(0), "Recovery not initiated");
        require(!recoveryRequests[wallet].isCompleted, "Recovery already completed");
        
        uint256 verifiedCount = 0;
        uint256 totalWeight = 0;
        
        for (uint256 i = 0; i < guardians[wallet].length; i++) {
            if (guardians[wallet][i].isVerified) {
                verifiedCount++;
                totalWeight += guardians[wallet][i].publicWeight;
            }
        }
        
        require(verifiedCount >= recoveryRequests[wallet].threshold, "Insufficient verified guardians");
        require(totalWeight >= recoveryRequests[wallet].threshold, "Insufficient total weight");
        
        recoveryRequests[wallet].isCompleted = true;
        
        emit RecoveryCompleted(wallet);
    }
    
    function getGuardians(address wallet) external view returns (Guardian[] memory) {
        return guardians[wallet];
    }
    
    function getRecoveryRequest(address wallet) external view returns (RecoveryRequest memory) {
        return recoveryRequests[wallet];
    }
    
    function isGuardianForWallet(address wallet, address guardian) external view returns (bool) {
        return isGuardian[wallet][guardian];
    }
}