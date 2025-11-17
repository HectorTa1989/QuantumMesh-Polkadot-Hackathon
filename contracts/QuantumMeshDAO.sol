// contracts/QuantumMeshDAO.sol

// SPDX-License-Identifier: MIT

pragma solidity ^0.8.19;

import “@openzeppelin/contracts/token/ERC20/ERC20.sol”;

import “@openzeppelin/contracts/token/ERC20/extensions/ERC20Votes.sol”;

import “@openzeppelin/contracts/access/AccessControl.sol”;

import “@openzeppelin/contracts/security/ReentrancyGuard.sol”;

import “@openzeppelin/contracts/utils/Counters.sol”;

import “@openzeppelin/contracts/utils/Timers.sol”;

/**

 * @title QuantumMeshDAO

 * @dev Decentralized governance for QuantumMesh protocol

 */

contract QuantumMeshDAO is AccessControl, ReentrancyGuard {

    using Counters for Counters.Counter;

    using Timers for Timers.BlockNumber;

    // Governance token

    IERC20Votes public immutable governanceToken;

    // Roles

    bytes32 public constant PROPOSER_ROLE = keccak256(”PROPOSER_ROLE”);

    bytes32 public constant EXECUTOR_ROLE = keccak256(”EXECUTOR_ROLE”);

    bytes32 public constant GUARDIAN_ROLE = keccak256(”GUARDIAN_ROLE”);

    // Proposal struct

    struct Proposal {

        uint256 id;

        address proposer;

        string title;

        string description;

        string ipfsHash;

        ProposalType proposalType;

        uint256 startBlock;

        uint256 endBlock;

        uint256 forVotes;

        uint256 againstVotes;

        uint256 abstainVotes;

        bool executed;

        bool cancelled;

        mapping(address => Receipt) receipts;

        bytes[] calldatas;

        address[] targets;

        uint256[] values;

    }

    // Vote receipt

    struct Receipt {

        bool hasVoted;

        uint8 support;

        uint256 votes;

    }

    // Proposal types

    enum ProposalType {

        PARAMETER_CHANGE,

        FUNDING_REQUEST,

        FEATURE_PROPOSAL,

        EMERGENCY_ACTION,

        NODE_REWARD_ADJUSTMENT,

        PROTOCOL_UPGRADE

    }

    // Proposal state

    enum ProposalState {

        Pending,

        Active,

        Canceled,

        Defeated,

        Succeeded,

        Queued,

        Expired,

        Executed

    }

    // Governance parameters

    uint256 public votingDelay = 1 days;

    uint256 public votingPeriod = 7 days;

    uint256 public proposalThreshold = 10000 * 10**18; // 10,000 tokens

    uint256 public quorum = 4; // 4% of total supply

    // Proposals storage

    Counters.Counter private proposalCount;

    mapping(uint256 => Proposal) public proposals;

    // Treasury

    address public treasury;

    uint256 public treasuryBalance;

    // Node rewards

    mapping(address => uint256) public nodeRewards;

    uint256 public totalNodeRewards;

    uint256 public rewardPerBlock = 1 * 10**18; // 1 QM token per block

    // Events

    event ProposalCreated(

        uint256 id,

        address proposer,

        string title,

        ProposalType proposalType,

        uint256 startBlock,

        uint256 endBlock

    );

    event VoteCast(

        address indexed voter,

        uint256 proposalId,

        uint8 support,

        uint256 votes,

        string reason

    );

    event ProposalExecuted(uint256 id);

    event ProposalCanceled(uint256 id);

    event NodeRewardClaimed(address indexed node, uint256 amount);

    event TreasuryFunded(address indexed from, uint256 amount);

    constructor(address _governanceToken, address _treasury) {

        governanceToken = IERC20Votes(_governanceToken);

        treasury = _treasury;

        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);

        _grantRole(PROPOSER_ROLE, msg.sender);

        _grantRole(GUARDIAN_ROLE, msg.sender);

    }

    /**

     * @dev Create a new proposal

     */

    function propose(

        string memory _title,

        string memory _description,

        string memory _ipfsHash,

        ProposalType _proposalType,

        address[] memory _targets,

        uint256[] memory _values,

        bytes[] memory _calldatas

    ) public returns (uint256) {

        require(

            governanceToken.getVotes(msg.sender) >= proposalThreshold,

            “Insufficient voting power”

        );

        require(

            _targets.length == _values.length && 

            _targets.length == _calldatas.length,

            “Invalid proposal data”

        );

        uint256 proposalId = proposalCount.current();

        proposalCount.increment();

        Proposal storage proposal = proposals[proposalId];

        proposal.id = proposalId;

        proposal.proposer = msg.sender;

        proposal.title = _title;

        proposal.description = _description;

        proposal.ipfsHash = _ipfsHash;

        proposal.proposalType = _proposalType;

        proposal.startBlock = block.number + votingDelay;

        proposal.endBlock = proposal.startBlock + votingPeriod;

        proposal.targets = _targets;

        proposal.values = _values;

        proposal.calldatas = _calldatas;

        emit ProposalCreated(

            proposalId,

            msg.sender,

            _title,

            _proposalType,

            proposal.startBlock,

            proposal.endBlock

        );

        return proposalId;

    }

    /**

     * @dev Cast a vote

     */

    function castVote(

        uint256 _proposalId,

        uint8 _support

    ) public returns (uint256) {

        return _castVote(msg.sender, _proposalId, _support, “”);

    }

    /**

     * @dev Cast a vote with reason

     */

    function castVoteWithReason(

        uint256 _proposalId,

        uint8 _support,

        string calldata _reason

    ) public returns (uint256) {

        return _castVote(msg.sender, _proposalId, _support, _reason);

    }

    /**

     * @dev Internal vote casting

     */

    function _castVote(

        address _voter,

        uint256 _proposalId,

        uint8 _support,

        string memory _reason

    ) internal returns (uint256) {

        require(state(_proposalId) == ProposalState.Active, “Voting closed”);

        require(_support <= 2, “Invalid vote type”);

        Proposal storage proposal = proposals[_proposalId];

        Receipt storage receipt = proposal.receipts[_voter];

        require(!receipt.hasVoted, “Already voted”);

        uint256 votes = governanceToken.getPastVotes(_voter, proposal.startBlock);

        require(votes > 0, “No voting power”);

        receipt.hasVoted = true;

        receipt.support = _support;

        receipt.votes = votes;

        if (_support == 0) {

            proposal.againstVotes += votes;

        } else if (_support == 1) {

            proposal.forVotes += votes;

        } else {

            proposal.abstainVotes += votes;

        }

        emit VoteCast(_voter, _proposalId, _support, votes, _reason);

        return votes;

    }

    /**

     * @dev Execute a successful proposal

     */

    function execute(uint256 _proposalId) public nonReentrant {

        require(

            state(_proposalId) == ProposalState.Succeeded,

            “Proposal not successful”

        );

        Proposal storage proposal = proposals[_proposalId];

        proposal.executed = true;

        // Execute proposal actions

        for (uint256 i = 0; i < proposal.targets.length; i++) {

            (bool success, ) = proposal.targets[i].call{value: proposal.values[i]}(

                proposal.calldatas[i]

            );

            require(success, “Transaction execution failed”);

        }

        emit ProposalExecuted(_proposalId);

    }

    /**

     * @dev Cancel a proposal (Guardian only)

     */

    function cancel(uint256 _proposalId) public onlyRole(GUARDIAN_ROLE) {

        ProposalState currentState = state(_proposalId);

        require(

            currentState != ProposalState.Executed &&

            currentState != ProposalState.Canceled,

            “Invalid state”

        );

        proposals[_proposalId].cancelled = true;

        emit ProposalCanceled(_proposalId);

    }

    /**

     * @dev Get proposal state

     */

    function state(uint256 _proposalId) public view returns (ProposalState) {

        Proposal storage proposal = proposals[_proposalId];

        if (proposal.cancelled) {

            return ProposalState.Canceled;

        }

        if (proposal.executed) {

            return ProposalState.Executed;

        }

        if (block.number < proposal.startBlock) {

            return ProposalState.Pending;

        }

        if (block.number <= proposal.endBlock) {

            return ProposalState.Active;

        }

        if (_quorumReached(_proposalId) && _voteSucceeded(_proposalId)) {

            return ProposalState.Succeeded;

        }

        return ProposalState.Defeated;

    }

    /**

     * @dev Check if quorum is reached

     */

    function _quorumReached(uint256 _proposalId) internal view returns (bool) {

        Proposal storage proposal = proposals[_proposalId];

        uint256 totalVotes = proposal.forVotes + proposal.againstVotes + proposal.abstainVotes;

        uint256 totalSupply = governanceToken.totalSupply();

        return totalVotes >= (totalSupply * quorum) / 100;

    }

    /**

     * @dev Check if vote succeeded

     */

    function _voteSucceeded(uint256 _proposalId) internal view returns (bool) {

        Proposal storage proposal = proposals[_proposalId];

        return proposal.forVotes > proposal.againstVotes;

    }

    /**

     * @dev Register as a node operator

     */

    function registerNode() external {

        require(

            governanceToken.balanceOf(msg.sender) >= 1000 * 10**18,

            “Insufficient stake”

        );

        nodeRewards[msg.sender] = block.number;

    }

    /**

     * @dev Claim node rewards

     */

    function claimNodeReward() external nonReentrant {

        uint256 lastClaim = nodeRewards[msg.sender];

        require(lastClaim > 0, “Not a registered node”);

        uint256 blocks = block.number - lastClaim;

        uint256 reward = blocks * rewardPerBlock;

        nodeRewards[msg.sender] = block.number;

        totalNodeRewards += reward;

        // Transfer rewards from treasury

        require(

            IERC20(governanceToken).transfer(msg.sender, reward),

            “Transfer failed”

        );

        emit NodeRewardClaimed(msg.sender, reward);

    }

    /**

     * @dev Fund the treasury

     */

    function fundTreasury() external payable {

        treasuryBalance += msg.value;

        emit TreasuryFunded(msg.sender, msg.value);

    }

    /**

     * @dev Update governance parameters (requires proposal)

     */

    function updateParameters(

        uint256 _votingDelay,

        uint256 _votingPeriod,

        uint256 _proposalThreshold,

        uint256 _quorum

    ) external onlyRole(EXECUTOR_ROLE) {

        votingDelay = _votingDelay;

        votingPeriod = _votingPeriod;

        proposalThreshold = _proposalThreshold;

        quorum = _quorum;

    }

    // Receive function

    receive() external payable {

        treasuryBalance += msg.value;

    }

}