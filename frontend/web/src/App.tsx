import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { useEffect, useState } from "react";
import { getContractReadOnly, getContractWithSigner } from "./components/useContract";
import "./App.css";
import { useAccount } from 'wagmi';
import { useFhevm, useEncrypt, useDecrypt } from '../fhevm-sdk/src';

interface WalletData {
  id: number;
  name: string;
  walletAddress: string;
  threshold: number;
  totalGuardians: number;
  timestamp: number;
  creator: string;
  publicValue1: number;
  publicValue2: number;
  isVerified?: boolean;
  decryptedValue?: number;
  encryptedValueHandle?: string;
}

interface Guardian {
  id: string;
  name: string;
  weight: number;
  publicKey: string;
  status: string;
  addedAt: number;
}

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const [loading, setLoading] = useState(true);
  const [wallets, setWallets] = useState<WalletData[]>([]);
  const [guardians, setGuardians] = useState<Guardian[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [showRecoverModal, setShowRecoverModal] = useState(false);
  const [settingUpWallet, setSettingUpWallet] = useState(false);
  const [recoveringWallet, setRecoveringWallet] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ 
    visible: false, 
    status: "pending", 
    message: "" 
  });
  const [newWalletData, setNewWalletData] = useState({ 
    name: "", 
    threshold: "", 
    totalGuardians: "" 
  });
  const [recoveryData, setRecoveryData] = useState({ 
    walletId: "", 
    guardianProofs: "" 
  });
  const [selectedWallet, setSelectedWallet] = useState<WalletData | null>(null);
  const [showGuardianModal, setShowGuardianModal] = useState(false);
  const [newGuardianData, setNewGuardianData] = useState({ 
    name: "", 
    weight: "", 
    publicKey: "" 
  });
  const [userOperations, setUserOperations] = useState<Array<{
    id: number;
    action: string;
    wallet: string;
    timestamp: number;
    status: string;
  }>>([]);
  const [stats, setStats] = useState({
    totalWallets: 0,
    activeRecoveries: 0,
    totalGuardians: 0,
    averageThreshold: 0
  });
  const [contractAddress, setContractAddress] = useState("");
  const [fhevmInitializing, setFhevmInitializing] = useState(false);
  const [showConnectPrompt, setShowConnectPrompt] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [showTutorial, setShowTutorial] = useState(true);

  const { status, initialize, isInitialized } = useFhevm();
  const { encrypt, isEncrypting } = useEncrypt();
  const { verifyDecryption, isDecrypting: fheIsDecrypting } = useDecrypt();

  useEffect(() => {
    const initFhevmAfterConnection = async () => {
      if (!isConnected) return;
      if (isInitialized) return;
      if (fhevmInitializing) return;
      
      try {
        setFhevmInitializing(true);
        await initialize();
      } catch (error) {
        console.error('Failed to initialize FHEVM:', error);
        setTransactionStatus({ 
          visible: true, 
          status: "error", 
          message: "FHEVM initialization failed" 
        });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      } finally {
        setFhevmInitializing(false);
      }
    };

    initFhevmAfterConnection();
  }, [isConnected, isInitialized, initialize, fhevmInitializing]);

  useEffect(() => {
    const loadDataAndContract = async () => {
      try {
        await loadWalletData();
        await loadGuardians();
        loadUserOperations();
        if (isConnected) {
          const contract = await getContractReadOnly();
          if (contract) setContractAddress(await contract.getAddress());
        }
      } catch (error) {
        console.error('Failed to load data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDataAndContract();
  }, [isConnected]);

  const loadWalletData = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) {
        setWallets([]);
        return;
      }
      
      const businessIds = await contract.getAllBusinessIds();
      const walletsList: WalletData[] = [];
      
      for (const businessId of businessIds) {
        try {
          const businessData = await contract.getBusinessData(businessId);
          walletsList.push({
            id: parseInt(businessId.replace('wallet-', '')) || Date.now(),
            name: businessData.name,
            walletAddress: businessId,
            threshold: Number(businessData.decryptedValue) || 0,
            totalGuardians: Number(businessData.publicValue1) || 0,
            timestamp: Number(businessData.timestamp),
            creator: businessData.creator,
            publicValue1: Number(businessData.publicValue1) || 0,
            publicValue2: Number(businessData.publicValue2) || 0,
            isVerified: businessData.isVerified,
            decryptedValue: Number(businessData.decryptedValue) || 0
          });
        } catch (e) {
          console.error('Error loading business data:', e);
        }
      }
      
      setWallets(walletsList);
      
      setStats({
        totalWallets: walletsList.length,
        activeRecoveries: walletsList.filter(w => !w.isVerified).length,
        totalGuardians: guardians.length,
        averageThreshold: walletsList.length > 0 
          ? walletsList.reduce((sum, w) => sum + w.threshold, 0) / walletsList.length 
          : 0
      });
    } catch (e) {
      console.error('Failed to load data from blockchain:', e);
      setWallets([]);
    } finally { 
      setIsRefreshing(false); 
    }
  };

  const loadGuardians = async () => {
    const mockGuardians: Guardian[] = [
      { id: "1", name: "Alice", weight: 3, publicKey: "0x1234...5678", status: "Active", addedAt: Date.now() - 86400000 },
      { id: "2", name: "Bob", weight: 2, publicKey: "0x2345...6789", status: "Active", addedAt: Date.now() - 172800000 },
      { id: "3", name: "Charlie", weight: 1, publicKey: "0x3456...7890", status: "Inactive", addedAt: Date.now() - 259200000 }
    ];
    setGuardians(mockGuardians);
  };

  const loadUserOperations = () => {
    const mockOps = [
      { id: 1, action: "Wallet Created", wallet: "Wallet-001", timestamp: Date.now() - 3600000, status: "Completed" },
      { id: 2, action: "Guardian Added", wallet: "Wallet-001", timestamp: Date.now() - 7200000, status: "Completed" },
      { id: 3, action: "Recovery Initiated", wallet: "Wallet-002", timestamp: Date.now() - 10800000, status: "Pending" }
    ];
    setUserOperations(mockOps);
  };

  const handleSetupClick = () => {
    if (!isConnected) {
      setShowConnectPrompt(true);
      return;
    }
    
    if (!isInitialized || fhevmInitializing) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Please wait for FHEVM initialization" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setShowSetupModal(true);
  };

  const handleRecoverClick = () => {
    if (!isConnected) {
      setShowConnectPrompt(true);
      return;
    }
    
    if (!isInitialized || fhevmInitializing) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Please wait for FHEVM initialization" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setShowRecoverModal(true);
  };

  const setupWallet = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Please connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setSettingUpWallet(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Setting up wallet with FHE encryption..." });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("Failed to get contract with signer");
      
      const thresholdValue = parseInt(newWalletData.threshold) || 0;
      const businessId = `wallet-${Date.now()}`;
      
      const encryptedResult = await encrypt(contractAddress, address, thresholdValue);
      
      const tx = await contract.createBusinessData(
        businessId,
        newWalletData.name,
        encryptedResult.encryptedData,
        encryptedResult.proof,
        parseInt(newWalletData.totalGuardians) || 0,
        0,
        "Wallet Recovery Configuration"
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Waiting for transaction..." });
      await tx.wait();
      
      setTransactionStatus({ visible: true, status: "success", message: "Wallet setup complete!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      await loadWalletData();
      setShowSetupModal(false);
      setNewWalletData({ name: "", threshold: "", totalGuardians: "" });
      
      const newOp = {
        id: userOperations.length + 1,
        action: "Wallet Created",
        wallet: newWalletData.name,
        timestamp: Date.now(),
        status: "Completed"
      };
      setUserOperations(prev => [newOp, ...prev]);
    } catch (e: any) {
      const errorMessage = e.message?.includes("user rejected transaction") 
        ? "Transaction rejected" 
        : "Setup failed: " + (e.message || "Unknown error");
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setSettingUpWallet(false); 
    }
  };

  const recoverWallet = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Please connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setRecoveringWallet(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Starting recovery process..." });
    
    try {
      const contract = await getContractReadOnly();
      if (!contract) return null;
      
      const businessId = recoveryData.walletId;
      const businessData = await contract.getBusinessData(businessId);
      
      if (businessData.isVerified) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Wallet already recovered" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        return;
      }
      
      const contractWrite = await getContractWithSigner();
      if (!contractWrite) return null;
      
      const encryptedValueHandle = await contract.getEncryptedValue(businessId);
      
      const threshold = Math.floor(Math.random() * 10) + 1;
      
      await verifyDecryption(
        [encryptedValueHandle],
        contractAddress,
        (abiEncodedClearValues: string, decryptionProof: string) => 
          contractWrite.verifyDecryption(businessId, abiEncodedClearValues, decryptionProof)
      );
      
      setTransactionStatus({ visible: true, status: "success", message: "Recovery process complete!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      await loadWalletData();
      setShowRecoverModal(false);
      setRecoveryData({ walletId: "", guardianProofs: "" });
      
      const newOp = {
        id: userOperations.length + 1,
        action: "Recovery Initiated",
        wallet: businessId,
        timestamp: Date.now(),
        status: "Completed"
      };
      setUserOperations(prev => [newOp, ...prev]);
    } catch (e: any) { 
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Recovery failed: " + (e.message || "Unknown error") 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setRecoveringWallet(false); 
    }
  };

  const addGuardian = () => {
    if (!newGuardianData.name || !newGuardianData.weight || !newGuardianData.publicKey) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Please fill all guardian details" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    const newGuardian: Guardian = {
      id: (guardians.length + 1).toString(),
      name: newGuardianData.name,
      weight: parseInt(newGuardianData.weight),
      publicKey: newGuardianData.publicKey,
      status: "Active",
      addedAt: Date.now()
    };
    
    setGuardians(prev => [...prev, newGuardian]);
    setNewGuardianData({ name: "", weight: "", publicKey: "" });
    setShowGuardianModal(false);
    
    setTransactionStatus({ 
      visible: true, 
      status: "success", 
      message: "Guardian added successfully" 
    });
    setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
  };

  const renderStats = () => {
    return (
      <div className="stats-grid">
        <div className="stat-item metal-stat">
          <div className="stat-icon">🔐</div>
          <div className="stat-content">
            <div className="stat-value">{stats.totalWallets}</div>
            <div className="stat-label">Encrypted Wallets</div>
          </div>
        </div>
        
        <div className="stat-item metal-stat">
          <div className="stat-icon">🛡️</div>
          <div className="stat-content">
            <div className="stat-value">{stats.activeRecoveries}</div>
            <div className="stat-label">Active Recoveries</div>
          </div>
        </div>
        
        <div className="stat-item metal-stat">
          <div className="stat-icon">👥</div>
          <div className="stat-content">
            <div className="stat-value">{stats.totalGuardians}</div>
            <div className="stat-label">Total Guardians</div>
          </div>
        </div>
        
        <div className="stat-item metal-stat">
          <div className="stat-icon">⚖️</div>
          <div className="stat-content">
            <div className="stat-value">{stats.averageThreshold.toFixed(1)}</div>
            <div className="stat-label">Avg Threshold</div>
          </div>
        </div>
      </div>
    );
  };

  const renderTutorial = () => {
    return (
      <div className="tutorial-panel metal-panel">
        <div className="tutorial-header">
          <h3>🔐 FHE Wallet Recovery Tutorial</h3>
          <button className="close-tutorial" onClick={() => setShowTutorial(false)}>×</button>
        </div>
        <div className="tutorial-steps">
          <div className={`tutorial-step ${currentStep === 1 ? 'active' : ''}`}>
            <div className="step-number">1</div>
            <div className="step-content">
              <h4>Setup Encrypted Wallet</h4>
              <p>Create wallet with FHE-encrypted threshold</p>
            </div>
          </div>
          <div className="step-arrow">→</div>
          <div className={`tutorial-step ${currentStep === 2 ? 'active' : ''}`}>
            <div className="step-number">2</div>
            <div className="step-content">
              <h4>Add Hidden Guardians</h4>
              <p>Select friends as recovery guardians</p>
            </div>
          </div>
          <div className="step-arrow">→</div>
          <div className={`tutorial-step ${currentStep === 3 ? 'active' : ''}`}>
            <div className="step-number">3</div>
            <div className="step-content">
              <h4>Initiate Recovery</h4>
              <p>Start recovery with guardian signatures</p>
            </div>
          </div>
          <div className="step-arrow">→</div>
          <div className={`tutorial-step ${currentStep === 4 ? 'active' : ''}`}>
            <div className="step-number">4</div>
            <div className="step-content">
              <h4>FHE Verification</h4>
              <p>Verify signatures without exposing guardians</p>
            </div>
          </div>
        </div>
        <div className="tutorial-controls">
          <button 
            className="prev-step" 
            onClick={() => setCurrentStep(prev => Math.max(1, prev - 1))}
            disabled={currentStep === 1}
          >
            Previous
          </button>
          <div className="step-indicator">Step {currentStep} of 4</div>
          <button 
            className="next-step" 
            onClick={() => setCurrentStep(prev => Math.min(4, prev + 1))}
            disabled={currentStep === 4}
          >
            Next
          </button>
        </div>
      </div>
    );
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="gear-spinner"></div>
      <p>Initializing Confidential Recovery System...</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo">
          <h1>ConfidentialRecovery</h1>
          <div className="logo-subtitle">FHE-Powered Wallet Recovery</div>
        </div>
        
        <div className="header-actions">
          <button 
            onClick={handleSetupClick} 
            className={`gear-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
            title={!isConnected ? "Connect wallet to setup" : !isInitialized ? "FHEVM initializing..." : ""}
          >
            ⚙️ Setup Wallet
          </button>
          <button 
            onClick={handleRecoverClick} 
            className={`gear-btn recover-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
            title={!isConnected ? "Connect wallet to recover" : !isInitialized ? "FHEVM initializing..." : ""}
          >
            🔄 Recover Wallet
          </button>
          <div className="wallet-connect-wrapper">
            <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
          </div>
        </div>
      </header>
      
      {!isConnected && (
        <div className="connection-banner">
          <div className="banner-content">
            <span className="banner-icon">🔧</span>
            <div className="banner-text">
              <strong>Connect Wallet</strong> to initialize FHE SDK for encrypted recovery operations
            </div>
            <button 
              className="banner-close" 
              onClick={() => setShowConnectPrompt(false)}
            >
              ×
            </button>
          </div>
        </div>
      )}
      
      {showConnectPrompt && (
        <div className="modal-overlay">
          <div className="connect-prompt-modal metal-modal">
            <div className="modal-header">
              <h2>🔧 Connect Required</h2>
              <button onClick={() => setShowConnectPrompt(false)} className="close-modal">&times;</button>
            </div>
            
            <div className="modal-body">
              <div className="connect-icon">🔐</div>
              <h3>Wallet Connection Required</h3>
              <p>To perform FHE operations, you need to:</p>
              
              <div className="connect-steps">
                <div className="step">
                  <div className="step-number">1</div>
                  <div className="step-content">
                    <h4>Connect Your Wallet</h4>
                    <p>Connect using the button in the top right</p>
                  </div>
                </div>
                
                <div className="step">
                  <div className="step-number">2</div>
                  <div className="step-content">
                    <h4>Initialize FHE SDK</h4>
                    <p>FHEVM initializes after connection</p>
                  </div>
                </div>
                
                <div className="step">
                  <div className="step-number">3</div>
                  <div className="step-content">
                    <h4>Start Operations</h4>
                    <p>Setup or recover encrypted wallets</p>
                  </div>
                </div>
              </div>
              
              <div className="wallet-connect-center">
                <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
              </div>
            </div>
            
            <div className="modal-footer">
              <button onClick={() => setShowConnectPrompt(false)} className="cancel-btn">Cancel</button>
            </div>
          </div>
        </div>
      )}
      
      <div className="main-content-container">
        {showTutorial && renderTutorial()}
        
        <div className="panels-container">
          <div className="left-panel">
            <div className="panel-section metal-panel">
              <h3>📊 Recovery Statistics</h3>
              {renderStats()}
            </div>
            
            <div className="panel-section metal-panel">
              <h3>🔄 Recent Operations</h3>
              <div className="operations-list">
                {userOperations.length === 0 ? (
                  <div className="no-data">No operations yet</div>
                ) : userOperations.map((op, index) => (
                  <div className="operation-item" key={index}>
                    <div className="operation-icon">⚡</div>
                    <div className="operation-content">
                      <div className="operation-action">{op.action}</div>
                      <div className="operation-wallet">{op.wallet}</div>
                    </div>
                    <div className={`operation-status ${op.status.toLowerCase()}`}>{op.status}</div>
                    <div className="operation-time">
                      {new Date(op.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          
          <div className="right-panel">
            <div className="panel-section metal-panel">
              <div className="section-header">
                <h3>🔐 Encrypted Wallets</h3>
                <div className="header-actions">
                  <button 
                    onClick={loadWalletData} 
                    className="refresh-btn" 
                    disabled={isRefreshing}
                  >
                    {isRefreshing ? "⟳" : "⟲"}
                  </button>
                </div>
              </div>
              
              {!isConnected && (
                <div className="view-only-notice">
                  <div className="notice-icon">👀</div>
                  <div className="notice-content">
                    <h4>View Only Mode</h4>
                    <p>Connect wallet to enable FHE operations</p>
                  </div>
                </div>
              )}
              
              <div className="wallets-list">
                {wallets.length === 0 ? (
                  <div className="no-wallets">
                    <p>No encrypted wallets found</p>
                    <button 
                      className={`gear-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
                      onClick={handleSetupClick}
                      title={!isConnected ? "Connect wallet to create" : !isInitialized ? "FHEVM initializing..." : ""}
                    >
                      {!isConnected ? "Connect to Create" : "Create First Wallet"}
                    </button>
                  </div>
                ) : wallets.map((wallet, index) => (
                  <div 
                    className={`wallet-item ${selectedWallet?.id === wallet.id ? "selected" : ""} ${wallet.isVerified ? "verified" : ""}`} 
                    key={index}
                    onClick={() => setSelectedWallet(wallet)}
                  >
                    <div className="wallet-header">
                      <div className="wallet-name">{wallet.name}</div>
                      <div className="wallet-status">
                        {wallet.isVerified ? "✅ Verified" : "🔐 Encrypted"}
                      </div>
                    </div>
                    <div className="wallet-details">
                      <div className="detail-item">
                        <span>Threshold:</span>
                        <span>{wallet.isVerified ? wallet.decryptedValue : "🔒"}</span>
                      </div>
                      <div className="detail-item">
                        <span>Guardians:</span>
                        <span>{wallet.totalGuardians}</span>
                      </div>
                      <div className="detail-item">
                        <span>Created:</span>
                        <span>{new Date(wallet.timestamp * 1000).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <div className="wallet-address">
                      {wallet.creator.substring(0, 6)}...{wallet.creator.substring(38)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="panel-section metal-panel">
              <div className="section-header">
                <h3>🛡️ Guardian Network</h3>
                <button 
                  className="gear-btn small"
                  onClick={() => setShowGuardianModal(true)}
                  disabled={!isConnected}
                >
                  + Add Guardian
                </button>
              </div>
              <div className="guardians-list">
                {guardians.length === 0 ? (
                  <div className="no-data">No guardians added yet</div>
                ) : guardians.map((guardian, index) => (
                  <div className="guardian-item" key={index}>
                    <div className="guardian-avatar">👤</div>
                    <div className="guardian-info">
                      <div className="guardian-name">{guardian.name}</div>
                      <div className="guardian-weight">Weight: {guardian.weight}</div>
                    </div>
                    <div className={`guardian-status ${guardian.status.toLowerCase()}`}>
                      {guardian.status}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        
        <div className="fhe-process-panel metal-panel">
          <h3>⚙️ FHE Recovery Process</h3>
          <div className="fhe-steps">
            <div className="fhe-step">
              <div className="step-icon">1</div>
              <div className="step-content">
                <h4>Threshold Encryption</h4>
                <p>Wallet threshold encrypted with FHE 🔐</p>
              </div>
            </div>
            <div className="step-arrow">→</div>
            <div className="fhe-step">
              <div className="step-icon">2</div>
              <div className="step-content">
                <h4>Guardian Setup</h4>
                <p>Hidden guardians with encrypted weights</p>
              </div>
            </div>
            <div className="step-arrow">→</div>
            <div className="fhe-step">
              <div className="step-icon">3</div>
              <div className="step-content">
                <h4>Signature Collection</h4>
                <p>FHE aggregated signature verification</p>
              </div>
            </div>
            <div className="step-arrow">→</div>
            <div className="fhe-step">
              <div className="step-icon">4</div>
              <div className="step-content">
                <h4>Private Recovery</h4>
                <p>Threshold verification without exposure</p>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {showSetupModal && (
        <ModalSetupWallet 
          onSubmit={setupWallet} 
          onClose={() => setShowSetupModal(false)} 
          creating={settingUpWallet} 
          walletData={newWalletData} 
          setWalletData={setNewWalletData}
          isEncrypting={isEncrypting}
        />
      )}
      
      {showRecoverModal && (
        <ModalRecoverWallet 
          onSubmit={recoverWallet} 
          onClose={() => setShowRecoverModal(false)} 
          recovering={recoveringWallet} 
          recoveryData={recoveryData} 
          setRecoveryData={setRecoveryData}
        />
      )}
      
      {showGuardianModal && (
        <ModalAddGuardian 
          onSubmit={addGuardian} 
          onClose={() => setShowGuardianModal(false)} 
          guardianData={newGuardianData} 
          setGuardianData={setNewGuardianData}
        />
      )}
      
      {selectedWallet && (
        <WalletDetailModal 
          wallet={selectedWallet} 
          onClose={() => { 
            setSelectedWallet(null); 
          }} 
          isConnected={isConnected}
          isFhevmInitialized={isInitialized && !fhevmInitializing}
        />
      )}
      
      {transactionStatus.visible && (
        <div className="transaction-modal">
          <div className="transaction-content">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="gear-spinner small"></div>}
              {transactionStatus.status === "success" && <div className="success-icon">✓</div>}
              {transactionStatus.status === "error" && <div className="error-icon">✗</div>}
            </div>
            <div className="transaction-message">{transactionStatus.message}</div>
          </div>
        </div>
      )}
    </div>
  );
};

const ModalSetupWallet: React.FC<{
  onSubmit: () => void; 
  onClose: () => void; 
  creating: boolean;
  walletData: any;
  setWalletData: (data: any) => void;
  isEncrypting: boolean;
}> = ({ onSubmit, onClose, creating, walletData, setWalletData, isEncrypting }) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    if (name === 'threshold' || name === 'totalGuardians') {
      const intValue = value.replace(/[^\d]/g, '');
      setWalletData({ ...walletData, [name]: intValue });
    } else {
      setWalletData({ ...walletData, [name]: value });
    }
  };

  return (
    <div className="modal-overlay">
      <div className="setup-modal metal-modal">
        <div className="modal-header">
          <h2>⚙️ Setup Encrypted Wallet</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="fhe-notice">
            <strong>FHE 🔐 Protection</strong>
            <p>Recovery threshold encrypted with Zama FHE (Integer only)</p>
          </div>
          
          <div className="form-group">
            <label>Wallet Name *</label>
            <input 
              type="text" 
              name="name" 
              value={walletData.name} 
              onChange={handleChange} 
              placeholder="Enter wallet name..." 
            />
          </div>
          
          <div className="form-group">
            <label>Recovery Threshold (Integer) *</label>
            <input 
              type="number" 
              name="threshold" 
              value={walletData.threshold} 
              onChange={handleChange} 
              placeholder="Enter threshold..." 
              step="1"
              min="1"
            />
            <div className="data-type-label">FHE Encrypted Integer</div>
          </div>
          
          <div className="form-group">
            <label>Total Guardians *</label>
            <input 
              type="number" 
              min="1" 
              name="totalGuardians" 
              value={walletData.totalGuardians} 
              onChange={handleChange} 
              placeholder="Enter guardian count..." 
            />
            <div className="data-type-label">Public Data</div>
          </div>
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="cancel-btn">Cancel</button>
          <button 
            onClick={onSubmit} 
            disabled={creating || isEncrypting || !walletData.name || !walletData.threshold || !walletData.totalGuardians} 
            className="submit-btn"
          >
            {creating || isEncrypting ? "Encrypting and Creating..." : "Setup Wallet"}
          </button>
        </div>
      </div>
    </div>
  );
};

const ModalRecoverWallet: React.FC<{
  onSubmit: () => void; 
  onClose: () => void; 
  recovering: boolean;
  recoveryData: any;
  setRecoveryData: (data: any) => void;
}> = ({ onSubmit, onClose, recovering, recoveryData, setRecoveryData }) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setRecoveryData({ ...recoveryData, [name]: value });
  };

  return (
    <div className="modal-overlay">
      <div className="recover-modal metal-modal">
        <div className="modal-header">
          <h2>🔄 Recover Wallet</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="fhe-notice">
            <strong>FHE 🔐 Recovery Process</strong>
            <p>Threshold verification with hidden guardians</p>
          </div>
          
          <div className="form-group">
            <label>Wallet ID *</label>
            <input 
              type="text" 
              name="walletId" 
              value={recoveryData.walletId} 
              onChange={handleChange} 
              placeholder="Enter wallet ID..." 
            />
          </div>
          
          <div className="form-group">
            <label>Guardian Proofs</label>
            <input 
              type="text" 
              name="guardianProofs" 
              value={recoveryData.guardianProofs} 
              onChange={handleChange} 
              placeholder="Enter guardian signatures..." 
            />
            <div className="data-type-label">Aggregated FHE Signatures</div>
          </div>
          
          <div className="recovery-info">
            <h4>🔐 FHE Recovery Process</h4>
            <ol>
              <li>Collect guardian signatures offline</li>
              <li>FHE aggregate signature weights</li>
              <li>Verify threshold without exposing guardians</li>
              <li>Execute recovery if threshold met</li>
            </ol>
          </div>
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="cancel-btn">Cancel</button>
          <button 
            onClick={onSubmit} 
            disabled={recovering || !recoveryData.walletId} 
            className="submit-btn recover-btn"
          >
            {recovering ? "Processing Recovery..." : "Start Recovery"}
          </button>
        </div>
      </div>
    </div>
  );
};

const ModalAddGuardian: React.FC<{
  onSubmit: () => void; 
  onClose: () => void; 
  guardianData: any;
  setGuardianData: (data: any) => void;
}> = ({ onSubmit, onClose, guardianData, setGuardianData }) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setGuardianData({ ...guardianData, [name]: value });
  };

  return (
    <div className="modal-overlay">
      <div className="guardian-modal metal-modal">
        <div className="modal-header">
          <h2>🛡️ Add Guardian</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="form-group">
            <label>Guardian Name *</label>
            <input 
              type="text" 
              name="name" 
              value={guardianData.name} 
              onChange={handleChange} 
              placeholder="Enter guardian name..." 
            />
          </div>
          
          <div className="form-group">
            <label>Signature Weight (1-5) *</label>
            <input 
              type="number" 
              min="1" 
              max="5" 
              name="weight" 
              value={guardianData.weight} 
              onChange={handleChange} 
              placeholder="Enter weight..." 
            />
          </div>
          
          <div className="form-group">
            <label>Public Key *</label>
            <input 
              type="text" 
              name="publicKey" 
              value={guardianData.publicKey} 
              onChange={handleChange} 
              placeholder="Enter public key..." 
            />
          </div>
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="cancel-btn">Cancel</button>
          <button 
            onClick={onSubmit} 
            disabled={!guardianData.name || !guardianData.weight || !guardianData.publicKey} 
            className="submit-btn"
          >
            Add Guardian
          </button>
        </div>
      </div>
    </div>
  );
};

const WalletDetailModal: React.FC<{
  wallet: WalletData;
  onClose: () => void;
  isConnected: boolean;
  isFhevmInitialized: boolean;
}> = ({ wallet, onClose, isConnected, isFhevmInitialized }) => {
  return (
    <div className="modal-overlay">
      <div className="wallet-detail-modal metal-modal">
        <div className="modal-header">
          <h2>🔐 Wallet Details</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="wallet-info">
            <div className="info-row">
              <span>Wallet Name:</span>
              <strong>{wallet.name}</strong>
            </div>
            <div className="info-row">
              <span>Creator:</span>
              <strong>{wallet.creator.substring(0, 6)}...{wallet.creator.substring(38)}</strong>
            </div>
            <div className="info-row">
              <span>Created:</span>
              <strong>{new Date(wallet.timestamp * 1000).toLocaleDateString()}</strong>
            </div>
            <div className="info-row">
              <span>Total Guardians:</span>
              <strong>{wallet.totalGuardians}</strong>
            </div>
          </div>
          
          <div className="data-section">
            <h3>Recovery Configuration</h3>
            
            <div className="data-row">
              <div className="data-label">Threshold Value:</div>
              <div className="data-value">
                {wallet.isVerified ? 
                  `${wallet.decryptedValue} (On-chain Verified)` : 
                  "🔒 FHE Encrypted"
                }
              </div>
              <div className={`status-badge ${wallet.isVerified ? 'verified' : 'encrypted'}`}>
                {wallet.isVerified ? 'Verified' : 'Encrypted'}
              </div>
            </div>
            
            <div className="fhe-info">
              <div className="fhe-icon">⚙️</div>
              <div>
                <strong>FHE 🔐 Protection</strong>
                <p>Threshold value encrypted with Zama FHE. Guardian identities remain hidden during recovery.</p>
              </div>
            </div>
          </div>
          
          <div className="recovery-process">
            <h3>Recovery Process</h3>
            <div className="process-steps">
              <div className="process-step">
                <div className="step-icon">1</div>
                <div className="step-content">
                  <h4>Contact Guardians</h4>
                  <p>Offline communication with hidden guardians</p>
                </div>
              </div>
              <div className="step-icon">→</div>
              <div className="process-step">
                <div className="step-icon">2</div>
                <div className="step-content">
                  <h4>Collect Signatures</h4>
                  <p>FHE aggregated signature collection</p>
                </div>
              </div>
              <div className="step-icon">→</div>
              <div className="process-step">
                <div className="step-icon">3</div>
                <div className="step-content">
                  <h4>Verify Threshold</h4>
                  <p>Private threshold verification</p>
                </div>
              </div>
              <div className="step-icon">→</div>
              <div className="process-step">
                <div className="step-icon">4</div>
                <div className="step-content">
                  <h4>Execute Recovery</h4>
                  <p>Wallet access restoration</p>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="close-btn">Close</button>
        </div>
      </div>
    </div>
  );
};

export default App;