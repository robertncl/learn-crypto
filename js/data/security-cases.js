/* Cases for the security lab. Wording is in js/i18n/en.js (sg.<id>.*, bug.<id>.*);
   the calls and contract code are shown as they are in every language. */

export const REQUESTS = [
  { id: 'transfer', safe: true, call: 'Send 0.5 ETH\nTo: 0x7E5F…5Bdf  (saved as “Mum”)\nNetwork fee: ~0.0004 ETH' },
  { id: 'mint', safe: false, call: 'setApprovalForAll(\n  operator: 0x3f9C…aa10,\n  approved: true\n)\nValue: 0 ETH' },
  { id: 'swap', safe: true, call: 'approve(\n  spender: 0x66a9…8Af  (exchange router),\n  amount:  500 USDC\n)' },
  { id: 'permit', safe: false, call: 'Signature request (no gas)\nPermit\n  owner:    you\n  spender:  0x91bE…07c2\n  value:    1157920892373161954235709850…\n  deadline: 2106-02-07' },
  { id: 'poison', safe: false, call: 'Send 12,000 USDC\nTo:        0x7E5F40A1c39bD2e8…4c19E1395Bdf\nLast time: 0x7E5F4552091A69125…b8b7215Bdf' },
  { id: 'login', safe: true, call: 'app.example.org wants you to sign in\nwith your Ethereum account.\n\nURI: https://app.example.org\nNonce: 8fK2pQ71\nIssued At: 2026-05-04T09:12:00Z' },
  { id: 'blind', safe: false, call: 'Sign message?\n0x5c1f0be2a94d…77e30a\n(data can’t be displayed)' },
  { id: 'delegate', safe: false, call: 'Authorization (EIP-7702)\nDelegate this account to:\n  0xD31a…9e04\nChain: all networks' },
];

/* `bad` lists the zero-based lines that count as finding the bug. */
export const BUGS = [
  {
    id: 'access',
    bad: [3, 4],
    code: `contract Vault {
  address public owner;

  function initialize(address newOwner) public {
    owner = newOwner;
  }

  function withdrawAll() public {
    require(msg.sender == owner, "not owner");
    payable(owner).transfer(address(this).balance);
  }
}`,
    fix: `function initialize(address newOwner) public {
  require(owner == address(0), "already set");
  owner = newOwner;
}`,
  },
  {
    id: 'origin',
    bad: [8],
    code: `contract Wallet {
  address public owner;

  constructor() {
    owner = msg.sender;
  }

  function pay(address payable to, uint amount) public {
    require(tx.origin == owner, "not owner");
    to.transfer(amount);
  }
}`,
    fix: 'require(msg.sender == owner, "not owner");',
  },
  {
    id: 'random',
    bad: [9, 10],
    code: `contract Lottery {
  address[] public players;

  function enter() public payable {
    require(msg.value == 0.1 ether, "ticket is 0.1 ETH");
    players.push(msg.sender);
  }

  function draw() public {
    uint seed = uint(keccak256(abi.encode(block.timestamp)));
    uint winner = seed % players.length;
    payable(players[winner]).transfer(address(this).balance);
    delete players;
  }
}`,
    fix: `// request a number from a verifiable random function (VRF),
// close ticket sales first, and draw in a later transaction
requestId = vrf.requestRandomWords(...);`,
  },
  {
    id: 'replay',
    bad: [5, 6],
    code: `contract Rewards {
  address signer;
  IERC20 token;

  function claim(uint amount, bytes calldata sig) public {
    bytes32 message = keccak256(abi.encode(msg.sender, amount));
    require(recover(message, sig) == signer, "bad signature");
    token.transfer(msg.sender, amount);
  }
}`,
    fix: `bytes32 message = keccak256(abi.encode(
  msg.sender, amount, nonces[msg.sender]++, address(this), block.chainid
));`,
  },
  {
    id: 'rounding',
    bad: [5],
    code: `contract Shop {
  uint constant FEE_BPS = 30; // 0.30%, in units of 1/10,000
  uint public fees;

  function buy(uint amount) public {
    uint fee = amount / 10_000 * FEE_BPS;
    fees += fee;
    token.transferFrom(msg.sender, address(this), amount);
    deliver(msg.sender, amount - fee);
  }
}`,
    fix: 'uint fee = (amount * FEE_BPS + 9_999) / 10_000; // multiply first, round up',
  },
];
