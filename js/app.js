/* ChainLab — interactive blockchain & cryptocurrency course (entry point) */

import { $, SUBTLE_OK } from './core/dom.js';
import { initI18n, t } from './core/i18n.js';
import { initRouter } from './core/router.js';
import { initTheme } from './core/theme.js';
import { initQuizzes } from './core/quiz.js';
import { updateProgressUI } from './core/progress.js';
import { initCopyButtons } from './core/copy.js';
import { initGlossary } from './core/glossary.js';
import { initPractice } from './core/practice.js';
import { initExam } from './core/exam.js';
import { initNetworkDemo, initNeedBlockchainDemo } from './demos/basics.js';
import { initHashPlayground, initAvalanche, initMerkleDemo, initHuntDemo, initCommitDemo } from './demos/hashing.js';
import { initChainDemo, initHeaderDemo, initForkDemo } from './demos/blocks.js';
import { initMiningSim, initHalvingDemo, initSoloOdds, initRetargetDemo } from './demos/mining.js';
import { initKeysDemo, initCurveDemo, initAddressDemo, initSeedDemo, initNonceDemo } from './demos/keys.js';
import { initStakeDemo, initFeeMarketDemo, initUtxoDemo, initRaceDemo, initFinalityDemo } from './demos/consensus.js';
import { initContractDemo, initGasDemo, initSelectorDemo, initEvmDemo, initBaseFeeDemo, initReentrancyDemo } from './demos/ethereum.js';
import { initNftDemo, initLinkRotDemo, initMarketplaceDemo } from './demos/nft.js';
import { initAmmDemo, initSandwichDemo, initImpermanentLossDemo, initLendingDemo } from './demos/defi.js';
import { initCaveDemo, initColoringDemo } from './demos/zk.js';
import { initScriptDemo, initChannelDemo, initRouteDemo } from './demos/script.js';
import { initRollupDemo, initFraudDemo, initSamplingDemo } from './demos/scaling.js';
import { initSigningDemo, initBugDemo, initOracleDemo, initCustodyDemo } from './demos/security.js';
import { initTriageDemo, initTraceDemo, initTaintDemo, initClusterDemo } from './demos/forensics.js';

/* ============================== Boot ============================== */

// Language first: it translates the page and sets <html lang> before anything reads the text.
await initI18n();
document.querySelector('meta[name="description"]')?.setAttribute('content', t('site.description'));

// Site chrome
initRouter();
initTheme();
initQuizzes();
initPractice();
initExam();
updateProgressUI();
initCopyButtons();
initGlossary();

// Demos in course order. These run on the pure-JS crypto in js/lib and work anywhere…
// 1 · Blockchain basics
initNetworkDemo();
initNeedBlockchainDemo();
// 2 · Hashing
initHuntDemo();
initCommitDemo();
// 3 · Blocks
initHeaderDemo();
initForkDemo();
// 4 · Mining
initMiningSim();
initSoloOdds();
initRetargetDemo();
initHalvingDemo();
// 5 · Keys
initCurveDemo();
initAddressDemo();
initNonceDemo();
// 6 · Consensus
initUtxoDemo();
initFeeMarketDemo();
initRaceDemo();
initStakeDemo();
initFinalityDemo();
// 7 · Ethereum
initContractDemo();
initSelectorDemo();
initEvmDemo();
initBaseFeeDemo();
initGasDemo();
initReentrancyDemo();
// 8 · NFTs
initLinkRotDemo();
initNftDemo();
initMarketplaceDemo();
// 9 · DeFi
initAmmDemo();
initSandwichDemo();
initImpermanentLossDemo();
initLendingDemo();
// 10 · Zero-knowledge proofs
initCaveDemo();
initColoringDemo();
// 11 · Bitcoin Script & Lightning
initScriptDemo();
initChannelDemo();
initRouteDemo();
// 12 · Scaling
initRollupDemo();
initFraudDemo();
initSamplingDemo();
// 13 · Security lab
initSigningDemo();
initBugDemo();
initOracleDemo();
initCustodyDemo();
// 14 · Chain analysis
initTriageDemo();
initTraceDemo();
initTaintDemo();
initClusterDemo();

// …while these use the browser's Web Crypto API, which needs a secure context (https or localhost).
if (SUBTLE_OK) {
  initHashPlayground();
  initAvalanche();
  initMerkleDemo();
  initChainDemo();
  initKeysDemo();
  initSeedDemo(); // PBKDF2 + HMAC-SHA512
} else {
  $('#crypto-warning').hidden = false;
}
